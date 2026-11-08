"use server";

import { getDb } from "@/db";
import { restaurants, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSession } from "@/lib/session";
import { createSession } from "@/lib/session";
import { put } from "@vercel/blob";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

async function uploadPhotoIfPresent(formData: FormData): Promise<string | undefined> {
  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) return undefined;
  const blob = await put(`listings/${Date.now()}-${file.name}`, file, {
    access: "public",
    addRandomSuffix: true,
  });
  return blob.url;
}

export async function registerListing(formData: FormData) {
  const name = String(formData.get("name") || "").trim();
  const cuisine = String(formData.get("cuisine") || "").trim();
  const area = String(formData.get("area") || "").trim();
  const address = String(formData.get("address") || "").trim();
  const ownerName = String(formData.get("ownerName") || "").trim();
  const whatsapp = String(formData.get("whatsapp") || "").trim();
  const halalAnswer = String(formData.get("halalAnswer") || "none") as "certified" | "friendly" | "none";
  const plan = String(formData.get("plan") || "free") as "free" | "featured";
  const lat = formData.get("lat") ? Number(formData.get("lat")) : null;
  const lng = formData.get("lng") ? Number(formData.get("lng")) : null;

  if (!name || !cuisine || !area || !address || !ownerName || !whatsapp) {
    return { error: "Please fill in every field so we know who to vet." };
  }

  const photoUrl = await uploadPhotoIfPresent(formData);
  const db = getDb();

  const session = await getSession();
  let ownerId = session?.userId;
  if (!session || session.role !== "restaurant") {
    const [owner] = await db
      .insert(users)
      .values({ name: ownerName, role: "restaurant", isGuest: false, whatsapp })
      .returning();
    ownerId = owner.id;
    await createSession({ userId: owner.id, name: owner.name, role: "restaurant", isGuest: false });
  }

  const [listing] = await db
    .insert(restaurants)
    .values({
      ownerId,
      name,
      cuisine,
      area,
      address,
      lat,
      lng,
      whatsapp,
      ownerName,
      photoUrl,
      halalAnswer,
      plan,
      status: "pending",
    })
    .returning();

  revalidatePath("/staff");
  redirect(`/partner/pending?id=${listing.id}`);
}

export async function editListing(id: string, formData: FormData) {
  const session = await getSession();
  if (!session || session.role !== "restaurant") return { error: "Not signed in." };

  const db = getDb();
  const listing = await db.query.restaurants.findFirst({ where: eq(restaurants.id, id) });
  if (!listing || listing.ownerId !== session.userId) return { error: "Listing not found." };

  const photoUrl = await uploadPhotoIfPresent(formData);

  const nextStatus = listing.status === "changes_requested" ? "pending" : listing.status;

  await db
    .update(restaurants)
    .set({
      name: String(formData.get("name") || listing.name),
      cuisine: String(formData.get("cuisine") || listing.cuisine),
      area: String(formData.get("area") || listing.area),
      address: String(formData.get("address") || listing.address),
      ownerName: String(formData.get("ownerName") || listing.ownerName),
      whatsapp: String(formData.get("whatsapp") || listing.whatsapp),
      halalAnswer: String(formData.get("halalAnswer") || listing.halalAnswer) as typeof listing.halalAnswer,
      plan: String(formData.get("plan") || listing.plan) as typeof listing.plan,
      photoUrl: photoUrl ?? listing.photoUrl,
      status: nextStatus,
      updatedAt: new Date(),
    })
    .where(eq(restaurants.id, id));

  revalidatePath("/staff");
  revalidatePath("/partner/dashboard");
  redirect("/partner/dashboard");
}
