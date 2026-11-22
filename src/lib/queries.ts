import "server-only";
import { getDb } from "@/db";
import { restaurants, posts, follows, users, placeSearchCache } from "@/db/schema";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { getPlaceDetails, searchRestaurantsNearby, type PlaceSummary } from "@/lib/places";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const SEARCH_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const GRID_DEGREES = 0.02; // ~2.2km — roughly one search radius per cell

function gridKeyFor(lat: number, lng: number, radiusM: number) {
  const cellLat = Math.round(lat / GRID_DEGREES) * GRID_DEGREES;
  const cellLng = Math.round(lng / GRID_DEGREES) * GRID_DEGREES;
  return `${cellLat.toFixed(2)},${cellLng.toFixed(2)}@${radiusM}`;
}

export async function searchRestaurantsNearbyCached({
  lat,
  lng,
  radiusM,
}: {
  lat: number;
  lng: number;
  radiusM: number;
}): Promise<PlaceSummary[]> {
  const db = getDb();
  const gridKey = gridKeyFor(lat, lng, radiusM);

  const cached = await db.query.placeSearchCache.findFirst({ where: eq(placeSearchCache.gridKey, gridKey) });
  if (cached && Date.now() - new Date(cached.fetchedAt).getTime() < SEARCH_CACHE_TTL_MS) {
    return cached.places as PlaceSummary[];
  }

  const places = await searchRestaurantsNearby({ lat, lng, radiusM });
  if (places.length > 0) {
    await db
      .insert(placeSearchCache)
      .values({ gridKey, places, fetchedAt: new Date() })
      .onConflictDoUpdate({ target: placeSearchCache.gridKey, set: { places, fetchedAt: new Date() } });
  } else if (cached) {
    // Overpass came back empty/failed this time — better to serve the stale
    // cache than nothing.
    return cached.places as PlaceSummary[];
  }
  return places;
}

export async function getOrCreateRestaurant(placeId: string) {
  const db = getDb();
  const existing = await db.query.restaurants.findFirst({ where: eq(restaurants.placeId, placeId) });

  const isStale = !existing || Date.now() - new Date(existing.lastSyncedAt).getTime() > ONE_DAY_MS;
  if (!isStale) return existing;

  let details;
  try {
    details = await getPlaceDetails(placeId);
  } catch {
    // Places API unreachable/misconfigured — fall back to whatever we already have cached.
    return existing ?? null;
  }
  if (!details) return existing ?? null;

  if (existing) {
    const [updated] = await db
      .update(restaurants)
      .set({
        name: details.name,
        address: details.address,
        lat: details.lat,
        lng: details.lng,
        primaryType: details.primaryType,
        photoUrl: details.photoUrl,
        lastSyncedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(restaurants.id, existing.id))
      .returning();
    return updated;
  }

  const [created] = await db
    .insert(restaurants)
    .values({
      placeId: details.placeId,
      name: details.name,
      address: details.address,
      lat: details.lat,
      lng: details.lng,
      primaryType: details.primaryType,
      photoUrl: details.photoUrl,
    })
    .returning();
  return created;
}

export async function getPostsForRestaurant(restaurantId: string) {
  const db = getDb();
  return db.query.posts.findMany({
    where: eq(posts.restaurantId, restaurantId),
    orderBy: desc(posts.createdAt),
    with: { user: true },
  });
}

export async function getPostsForUser(userId: string) {
  const db = getDb();
  return db.query.posts.findMany({
    where: eq(posts.userId, userId),
    orderBy: desc(posts.createdAt),
    with: { restaurant: true },
  });
}

export async function getUserById(id: string) {
  const db = getDb();
  return db.query.users.findFirst({ where: eq(users.id, id) });
}

export async function getUserByUsername(username: string) {
  const db = getDb();
  return db.query.users.findFirst({ where: eq(users.username, username) });
}

export async function getFollowCounts(userId: string) {
  const db = getDb();
  const [[followers], [following]] = await Promise.all([
    db.select({ count: sql<number>`count(*)` }).from(follows).where(eq(follows.followingId, userId)),
    db.select({ count: sql<number>`count(*)` }).from(follows).where(eq(follows.followerId, userId)),
  ]);
  return { followers: Number(followers?.count ?? 0), following: Number(following?.count ?? 0) };
}

export async function isFollowing(followerId: string, followingId: string) {
  const db = getDb();
  const row = await db.query.follows.findFirst({
    where: and(eq(follows.followerId, followerId), eq(follows.followingId, followingId)),
  });
  return !!row;
}

export async function getFeedForUser(userId: string, limit = 30) {
  const db = getDb();
  const followed = await db.query.follows.findMany({ where: eq(follows.followerId, userId) });
  const followedIds = followed.map((f) => f.followingId);
  if (followedIds.length === 0) return [];

  return db.query.posts.findMany({
    where: inArray(posts.userId, followedIds),
    orderBy: desc(posts.createdAt),
    limit,
    with: { user: true, restaurant: true },
  });
}

export async function getTrendingNearby(limit = 20) {
  const db = getDb();
  return db.query.posts.findMany({
    orderBy: desc(posts.createdAt),
    limit,
    with: { user: true, restaurant: true },
  });
}

export async function getRestaurantsForUser(userId: string) {
  const db = getDb();
  const rows = await db
    .selectDistinct({
      id: restaurants.id,
      placeId: restaurants.placeId,
      name: restaurants.name,
      lat: restaurants.lat,
      lng: restaurants.lng,
    })
    .from(posts)
    .innerJoin(restaurants, eq(posts.restaurantId, restaurants.id))
    .where(eq(posts.userId, userId));
  return rows;
}
