"use server";

import { getDb } from "@/db";
import { ratings, listingReports, dishes, restaurants } from "@/db/schema";
import { and, eq, sql } from "drizzle-orm";
import { getSession } from "@/lib/session";
import { revalidatePath } from "next/cache";

export async function submitRating(restaurantId: string, formData: FormData) {
  const session = await getSession();
  if (!session) return { error: "You need an account (or guest) to rate a restaurant." };

  const rating = Number(formData.get("rating"));
  const note = String(formData.get("note") || "").slice(0, 1000);
  const dishName = String(formData.get("dishName") || "").trim() || null;

  if (Number.isNaN(rating) || rating < 0 || rating > 4) {
    return { error: "Pick a rating." };
  }

  const db = getDb();

  let dishId: string | null = null;
  if (dishName) {
    const existing = await db.query.dishes.findFirst({
      where: and(eq(dishes.restaurantId, restaurantId), sql`lower(${dishes.name}) = lower(${dishName})`),
    });
    if (existing) {
      dishId = existing.id;
      await db
        .update(dishes)
        .set({ travellerRecommendCount: existing.travellerRecommendCount + 1 })
        .where(eq(dishes.id, existing.id));
    } else {
      const [created] = await db
        .insert(dishes)
        .values({ restaurantId, name: dishName, travellerRecommendCount: 1 })
        .returning();
      dishId = created.id;
    }
  }

  await db
    .insert(ratings)
    .values({ restaurantId, userId: session.userId, rating, note, dishId, dishName })
    .onConflictDoUpdate({
      target: [ratings.restaurantId, ratings.userId],
      set: { rating, note, dishId, dishName, updatedAt: new Date() },
    });

  revalidatePath(`/explore/${restaurantId}`);
  return { ok: true };
}

export async function reportListing(restaurantId: string, formData: FormData) {
  const session = await getSession();
  const reason = String(formData.get("reason") || "").trim();
  if (!reason) return { error: "Tell us what's wrong." };

  const db = getDb();
  const restaurant = await db.query.restaurants.findFirst({ where: eq(restaurants.id, restaurantId) });
  if (!restaurant) return { error: "Restaurant not found." };

  await db.insert(listingReports).values({
    restaurantId,
    restaurantName: restaurant.name,
    userId: session?.userId ?? null,
    reason: reason.slice(0, 1000),
  });

  return { ok: true };
}
