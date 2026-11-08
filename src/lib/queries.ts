import "server-only";
import { getDb } from "@/db";
import { restaurants, dishes, ratings, vettingReports, listingReports, users } from "@/db/schema";
import { eq, desc, sql } from "drizzle-orm";

export async function getApprovedRestaurants() {
  const db = getDb();
  return db.query.restaurants.findMany({
    where: eq(restaurants.status, "approved"),
    orderBy: desc(restaurants.updatedAt),
  });
}

export async function getRestaurantById(id: string) {
  const db = getDb();
  return db.query.restaurants.findFirst({ where: eq(restaurants.id, id) });
}

export async function getDishesForRestaurant(restaurantId: string) {
  const db = getDb();
  return db.query.dishes.findMany({
    where: eq(dishes.restaurantId, restaurantId),
    orderBy: desc(dishes.travellerRecommendCount),
  });
}

export async function getRatingsForRestaurant(restaurantId: string, limit = 10) {
  const db = getDb();
  return db.query.ratings.findMany({
    where: eq(ratings.restaurantId, restaurantId),
    orderBy: desc(ratings.updatedAt),
    limit,
  });
}

export async function getRatingSummary(restaurantId: string) {
  const db = getDb();
  const rows = await db
    .select({ avg: sql<number>`avg(${ratings.rating})`, count: sql<number>`count(*)` })
    .from(ratings)
    .where(eq(ratings.restaurantId, restaurantId));
  return rows[0] ?? { avg: null, count: 0 };
}

export async function getVettingReports(restaurantId: string) {
  const db = getDb();
  return db.query.vettingReports.findMany({
    where: eq(vettingReports.restaurantId, restaurantId),
    orderBy: desc(vettingReports.createdAt),
  });
}

export async function getPendingListings() {
  const db = getDb();
  return db.query.restaurants.findMany({
    where: sql`${restaurants.status} in ('pending', 'changes_requested')`,
    orderBy: desc(restaurants.createdAt),
  });
}

export async function getListingReportsForRestaurant(restaurantId: string) {
  const db = getDb();
  return db.query.listingReports.findMany({
    where: eq(listingReports.restaurantId, restaurantId),
    orderBy: desc(listingReports.createdAt),
  });
}

export async function getUserById(id: string) {
  const db = getDb();
  return db.query.users.findFirst({ where: eq(users.id, id) });
}

export async function getListingByWhatsapp(whatsapp: string) {
  const db = getDb();
  const digits = whatsapp.replace(/\D/g, "");
  const all = await db.query.restaurants.findMany();
  return all.find((r) => r.whatsapp.replace(/\D/g, "") === digits) ?? null;
}

export async function getListingByOwner(ownerId: string) {
  const db = getDb();
  return db.query.restaurants.findFirst({ where: eq(restaurants.ownerId, ownerId) });
}
