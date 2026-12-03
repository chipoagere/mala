"use server";

import { getDb } from "@/db";
import { withUserContext } from "@/db/rls";
import { restaurants, restaurantClaims } from "@/db/schema";
import { eq } from "drizzle-orm";
import { put } from "@vercel/blob";
import { auth } from "@/lib/auth";
import { getOrCreateRestaurant } from "@/lib/queries";
import { restaurantFallbackFromSearchParams } from "@/lib/places";
import { DIET_TAGS, type DietTag } from "@/lib/places";
import { processUploadedImage, MAX_UPLOAD_BYTES } from "@/lib/image";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { revalidatePath } from "next/cache";

const MAX_OWNER_PHOTOS = 12;

// ---------------------------------------------------------------------------
// Claim submission
// ---------------------------------------------------------------------------
export async function submitRestaurantClaim(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in to claim a restaurant." };
  const userId = session.user.id;

  const allowed = await checkRateLimit(`restaurant-claim:${userId}`, RATE_LIMITS.restaurantClaim.limit, RATE_LIMITS.restaurantClaim.windowSeconds);
  if (!allowed) return { error: "Too many claims submitted — try again later." };

  const contactName = String(formData.get("contactName") || "").trim().slice(0, 120);
  const role = String(formData.get("role") || "");
  const phone = String(formData.get("phone") || "").trim().slice(0, 40);
  const email = String(formData.get("email") || "").trim().toLowerCase().slice(0, 200);
  const instagram = String(formData.get("instagram") || "").trim().slice(0, 60) || null;
  const source = String(formData.get("source") || "").trim().slice(0, 60) || null;

  if (!contactName || !phone || !email) return { error: "Fill in your name, phone and email." };
  if (!["owner", "manager", "staff"].includes(role)) return { error: "Pick your role." };

  // Either an existing restaurant was picked (placeId) or a new one is being
  // added on the spot (name/address/lat/lng), same two-path pattern as
  // creating a post against a never-before-seen place.
  const placeId = String(formData.get("placeId") || "").trim();
  let restaurant;
  if (placeId) {
    restaurant = await getOrCreateRestaurant(placeId);
  } else {
    const name = String(formData.get("newName") || "").trim().slice(0, 160);
    const address = String(formData.get("newAddress") || "").trim().slice(0, 300);
    const lat = Number(formData.get("newLat"));
    const lng = Number(formData.get("newLng"));
    if (!name || !address || Number.isNaN(lat) || Number.isNaN(lng)) {
      return { error: "Drop a pin and fill in the name and address for your restaurant." };
    }
    const fallback = restaurantFallbackFromSearchParams({ name, address, lat: String(lat), lng: String(lng) });
    if (!fallback) return { error: "Couldn't read that location — try dropping the pin again." };
    // A fresh placeId namespaced so it never collides with a real provider id.
    const generatedPlaceId = `mala-manual-${crypto.randomUUID()}`;
    restaurant = await getOrCreateRestaurant(generatedPlaceId, fallback);
  }
  if (!restaurant) return { error: "Couldn't find or create that restaurant — try again." };

  const alreadyClaimed = restaurant.claimStatus === "claimed";

  const [claim] = await withUserContext(userId, (tx) =>
    tx
      .insert(restaurantClaims)
      .values({
        restaurantId: restaurant.id,
        claimantId: userId,
        contactName,
        role: role as "owner" | "manager" | "staff",
        phone,
        email,
        instagram,
        source,
        // A second claim on an already-claimed place is never auto-approved —
        // flagged here so admin sees it needs manual review, not a rubber stamp.
        note: alreadyClaimed ? "Restaurant already has an approved owner — needs manual review." : null,
      })
      .returning(),
  );

  if (restaurant.claimStatus === "unclaimed") {
    await withUserContext(userId, (tx) => tx.update(restaurants).set({ claimStatus: "pending" }).where(eq(restaurants.id, restaurant.id)));
  }

  revalidatePath("/restaurants/claim");
  return { ok: true, claimId: claim.id };
}

// ---------------------------------------------------------------------------
// Admin review
// ---------------------------------------------------------------------------
export async function approveRestaurantClaim(claimId: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };
  const adminId = session.user.id;

  // restaurant_claims' SELECT policy casts current_setting('app.user_id')
  // to uuid — a plain (no-context) read crashes once that cast runs with
  // nothing set, so this reads through withUserContext like every other
  // RLS-scoped table in this codebase (saves/notifications/conversations/...).
  const found = await withUserContext(adminId, async (tx) => {
    const claim = await tx.query.restaurantClaims.findFirst({ where: eq(restaurantClaims.id, claimId) });
    if (!claim) return false;
    await tx
      .update(restaurantClaims)
      .set({ status: "approved", reviewedBy: adminId, reviewedAt: new Date() })
      .where(eq(restaurantClaims.id, claimId));
    await tx.update(restaurants).set({ ownerId: claim.claimantId, claimStatus: "claimed" }).where(eq(restaurants.id, claim.restaurantId));
    return true;
  });
  if (!found) return { error: "Claim not found." };

  revalidatePath("/admin/restaurants");
  return { ok: true };
}

export async function rejectRestaurantClaim(claimId: string, note: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };
  const adminId = session.user.id;

  await withUserContext(adminId, (tx) =>
    tx
      .update(restaurantClaims)
      .set({ status: "rejected", reviewedBy: adminId, reviewedAt: new Date(), note: note.trim().slice(0, 500) || null })
      .where(eq(restaurantClaims.id, claimId)),
  );

  revalidatePath("/admin/restaurants");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Owner profile editing — restaurants has no per-row RLS (it's synced from a
// public places API by plain getDb() writes everywhere else in the app), so
// ownership is enforced here in the action, same as e.g. deletePost's
// `post.userId !== session.user.id` check elsewhere in this codebase.
// ---------------------------------------------------------------------------
export async function updateRestaurantProfile(restaurantId: string, formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };

  const db = getDb();
  const restaurant = await db.query.restaurants.findFirst({ where: eq(restaurants.id, restaurantId) });
  if (!restaurant || restaurant.ownerId !== session.user.id) return { error: "Not found." };

  const description = String(formData.get("description") || "").trim().slice(0, 500) || null;
  const menuUrl = String(formData.get("menuUrl") || "").trim().slice(0, 300) || null;
  const whatsapp = String(formData.get("whatsapp") || "").trim().slice(0, 40) || null;
  const dietTags = DIET_TAGS.filter((tag) => formData.get(`diet_${tag}`) === "on");

  const hours: Record<string, string> = {};
  for (const day of ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]) {
    const value = String(formData.get(`hours_${day}`) || "").trim().slice(0, 40);
    if (value) hours[day] = value;
  }

  // New photos get appended to whatever the owner already has, capped —
  // same re-encode-strips-EXIF treatment as post photos.
  const newFiles = formData
    .getAll("photos")
    .filter((f): f is File => f instanceof File && f.size > 0 && f.size <= MAX_UPLOAD_BYTES);
  const existingPhotos = restaurant.ownerPhotos ?? [];
  const room = Math.max(0, MAX_OWNER_PHOTOS - existingPhotos.length);
  const uploaded = await Promise.all(
    newFiles.slice(0, room).map(async (file) => {
      const processed = await processUploadedImage(await file.arrayBuffer());
      const result = await put(`restaurants/${restaurantId}-${Date.now()}.jpg`, processed, {
        access: "public",
        addRandomSuffix: true,
        contentType: "image/jpeg",
      });
      return result.url;
    }),
  );
  const ownerPhotos = [...existingPhotos, ...uploaded];

  await db
    .update(restaurants)
    .set({
      ownerDescription: description,
      ownerMenuUrl: menuUrl,
      ownerWhatsapp: whatsapp,
      ownerDietTags: dietTags as DietTag[],
      ownerHours: Object.keys(hours).length > 0 ? hours : null,
      ownerPhotos,
      updatedAt: new Date(),
    })
    .where(eq(restaurants.id, restaurantId));

  revalidatePath("/restaurants/dashboard");
  revalidatePath(`/restaurant/${restaurant.placeId}`);
  return { ok: true };
}

export async function removeRestaurantPhoto(restaurantId: string, photoUrl: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };

  const db = getDb();
  const restaurant = await db.query.restaurants.findFirst({ where: eq(restaurants.id, restaurantId) });
  if (!restaurant || restaurant.ownerId !== session.user.id) return { error: "Not found." };

  const photos = (restaurant.ownerPhotos ?? []).filter((p) => p !== photoUrl);
  await db.update(restaurants).set({ ownerPhotos: photos }).where(eq(restaurants.id, restaurantId));

  revalidatePath("/restaurants/dashboard");
  return { ok: true };
}
