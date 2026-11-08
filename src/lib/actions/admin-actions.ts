"use server";

import { getDb } from "@/db";
import { restaurants, vettingReports, dishes } from "@/db/schema";
import { eq, and, sql } from "drizzle-orm";
import { getSession } from "@/lib/session";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

async function requireStaff() {
  const session = await getSession();
  if (!session || session.role !== "staff") {
    throw new Error("Staff access only.");
  }
  return session;
}

export async function logVettingVisit(restaurantId: string, formData: FormData) {
  await requireStaff();

  const vetterCode = String(formData.get("vetterCode") || "").trim();
  const foodScore = Number(formData.get("foodScore"));
  const cleanlinessScore = Number(formData.get("cleanlinessScore"));
  const valueScore = Number(formData.get("valueScore"));
  const wouldSendStranger = formData.get("wouldSendStranger") === "yes";
  const claimsHalal = formData.get("claimsHalal") === "yes";
  const staffCanExplain = formData.get("staffCanExplain") === "yes";
  const halalNotes = String(formData.get("halalNotes") || "").trim() || null;
  const privateNote = String(formData.get("privateNote") || "").trim() || null;

  if (!vetterCode || [foodScore, cleanlinessScore, valueScore].some((s) => Number.isNaN(s) || s < 1 || s > 5)) {
    return { error: "Fill in the vetter code and score every category 1-5." };
  }

  const db = getDb();
  await db.insert(vettingReports).values({
    restaurantId,
    vetterCode,
    foodScore,
    cleanlinessScore,
    valueScore,
    wouldSendStranger,
    claimsHalal,
    staffCanExplain,
    halalNotes,
    privateNote,
  });

  const dishName = String(formData.get("dishName") || "").trim();
  if (dishName) {
    const vibe = (String(formData.get("vibe") || "") || null) as "spicy" | "comforting" | "sharing" | null;
    const mustOrder = formData.get("mustOrder") === "yes";
    const description = String(formData.get("dishDescription") || "").trim() || null;

    const existing = await db.query.dishes.findFirst({
      where: and(eq(dishes.restaurantId, restaurantId), sql`lower(${dishes.name}) = lower(${dishName})`),
    });

    if (existing) {
      await db
        .update(dishes)
        .set({
          vetterRecommendCount: existing.vetterRecommendCount + 1,
          mustOrder: existing.mustOrder || mustOrder,
          vibe: vibe ?? existing.vibe,
          description: description ?? existing.description,
        })
        .where(eq(dishes.id, existing.id));
    } else {
      await db.insert(dishes).values({
        restaurantId,
        name: dishName,
        description,
        vibe,
        mustOrder,
        vetterRecommendCount: 1,
      });
    }
  }

  revalidatePath(`/staff/listings/${restaurantId}`);
  redirect(`/staff/listings/${restaurantId}`);
}

export async function reviewListing(
  restaurantId: string,
  decision: "approved" | "changes_requested" | "rejected",
  formData: FormData,
) {
  await requireStaff();

  const db = getDb();
  const restaurant = await db.query.restaurants.findFirst({ where: eq(restaurants.id, restaurantId) });
  if (!restaurant) return { error: "Listing not found." };

  if (decision === "approved") {
    const count = await db
      .select({ count: sql<number>`count(*)` })
      .from(vettingReports)
      .where(eq(vettingReports.restaurantId, restaurantId));
    if (Number(count[0]?.count ?? 0) < restaurant.vettingVisitsRequired) {
      return { error: `Needs at least ${restaurant.vettingVisitsRequired} vetting visits before approval.` };
    }
  }

  const reviewNote = String(formData.get("reviewNote") || "").trim() || null;

  await db
    .update(restaurants)
    .set({ status: decision, reviewNote, updatedAt: new Date() })
    .where(eq(restaurants.id, restaurantId));

  revalidatePath("/staff");
  revalidatePath(`/staff/listings/${restaurantId}`);
  revalidatePath("/explore");
  redirect("/staff");
}
