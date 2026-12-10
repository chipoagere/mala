import "server-only";
import { getDb } from "@/db";
import { withUserContext } from "@/db/rls";
import { getStreak } from "@/lib/streaks";
import { applyFeaturedPinning } from "@/lib/restaurant-business";
import {
  restaurants,
  posts,
  follows,
  users,
  placeSearchCache,
  likes,
  comments,
  saves,
  postTags,
  notifications,
  blocks,
  reports,
  placeSuggestions,
  minutes,
  minuteLikes,
  conversations,
  messages,
} from "@/db/schema";
import { and, desc, eq, gte, ilike, inArray, isNull, lte, ne, notInArray, or, sql } from "drizzle-orm";
import { getPlaceDetails, searchRestaurantsNearby, PlacesProviderUnavailableError, type PlaceSummary, type DietTag } from "@/lib/places";
import { haversineKm } from "@/lib/geo";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
// Cached aggressively — a place's restaurant list barely changes hour to
// hour, so a stale-for-a-day cache is a better trade than re-querying the
// places provider as usage grows.
const SEARCH_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MIN_GRID_DEGREES = 0.02; // ~2.2km — finest cell, used for close-in (high zoom) searches

// Both the grid cell size and the radius get snapped to coarser steps as the
// search radius grows, so e.g. two map viewports a few hundred meters apart
// at the same zoom — or two "nearby restaurants" lookups a city block apart
// — land on the same cache entry instead of each minting its own.
function quantizeRadius(radiusM: number) {
  if (radiusM <= 2000) return Math.ceil(radiusM / 500) * 500;
  if (radiusM <= 10000) return Math.ceil(radiusM / 1000) * 1000;
  return Math.ceil(radiusM / 5000) * 5000;
}

function gridKeyFor(lat: number, lng: number, radiusM: number) {
  const quantizedRadius = quantizeRadius(radiusM);
  const cellDegrees = Math.max(MIN_GRID_DEGREES, (quantizedRadius / 111_000) * 0.5);
  const cellLat = Math.round(lat / cellDegrees) * cellDegrees;
  const cellLng = Math.round(lng / cellDegrees) * cellDegrees;
  return `${cellLat.toFixed(3)},${cellLng.toFixed(3)}@${quantizedRadius}`;
}

export async function searchRestaurantsNearbyCached({
  lat,
  lng,
  radiusM,
}: {
  lat: number;
  lng: number;
  radiusM: number;
}): Promise<{ places: PlaceSummary[]; busy: boolean }> {
  const db = getDb();
  const gridKey = gridKeyFor(lat, lng, radiusM);

  const cached = await db.query.placeSearchCache.findFirst({ where: eq(placeSearchCache.gridKey, gridKey) });
  if (cached && Date.now() - new Date(cached.fetchedAt).getTime() < SEARCH_CACHE_TTL_MS) {
    return { places: cached.places as PlaceSummary[], busy: false };
  }

  let places: PlaceSummary[];
  try {
    places = await searchRestaurantsNearby({ lat, lng, radiusM: quantizeRadius(radiusM) });
  } catch (err) {
    if (err instanceof PlacesProviderUnavailableError && cached) {
      // Busy right now, but we have something (possibly stale) to show.
      return { places: cached.places as PlaceSummary[], busy: false };
    }
    if (err instanceof PlacesProviderUnavailableError) {
      return { places: [], busy: true };
    }
    throw err;
  }

  if (places.length > 0) {
    await db
      .insert(placeSearchCache)
      .values({ gridKey, places, fetchedAt: new Date() })
      .onConflictDoUpdate({ target: placeSearchCache.gridKey, set: { places, fetchedAt: new Date() } });
  } else if (cached) {
    // The provider came back genuinely empty this time — still better to
    // serve the stale cache than flip-flop a place in and out of view.
    return { places: cached.places as PlaceSummary[], busy: false };
  }
  return { places, busy: false };
}

// Restaurants we already know about (posted to, or previously viewed) within
// a bounding box around a point. Merged into the live provider results so a
// restaurant someone already posted to never silently drops off the map —
// e.g. because the places provider is rate-limited, the search cache cell is
// stale, or the live query's result cap excluded it this time.
async function getKnownRestaurantsNear(lat: number, lng: number, radiusM: number): Promise<PlaceSummary[]> {
  const db = getDb();
  const degreeSpan = radiusM / 111_000; // ~111km per degree of latitude
  const rows = await db.query.restaurants.findMany({
    where: and(
      gte(restaurants.lat, lat - degreeSpan),
      lte(restaurants.lat, lat + degreeSpan),
      gte(restaurants.lng, lng - degreeSpan),
      lte(restaurants.lng, lng + degreeSpan),
    ),
  });
  return rows.map((r) => ({
    placeId: r.placeId,
    name: r.name,
    address: r.address,
    lat: r.lat,
    lng: r.lng,
    primaryType: r.primaryType,
    photoUrl: r.photoUrl,
    dietTags: (r.dietTags as DietTag[]) ?? [],
  }));
}

export type PlaceWithPostInfo = PlaceSummary & {
  postCount: number;
  latestPhoto: string | null;
  featured: boolean;
  featuredUntil: string | null;
};

// Pins on the map show a tiny circular photo once a place has a post — this
// looks up, for a batch of already-known placeIds, how many posts each has
// and the most recent post's first photo. Only placeIds matching a row we
// already have (i.e. someone's posted or viewed it before) can have posts,
// so places the provider returned that we've never touched get zero/none back.
// Also attaches Featured status for the map/search pinning in
// restaurant-business.ts's applyFeaturedPinning.
async function attachPostInfo(places: PlaceSummary[]): Promise<PlaceWithPostInfo[]> {
  if (places.length === 0) return [];
  const db = getDb();
  const placeIds = places.map((p) => p.placeId);

  const restaurantRows = await db.query.restaurants.findMany({
    where: inArray(restaurants.placeId, placeIds),
    columns: { id: true, placeId: true, featured: true, featuredUntil: true },
  });
  if (restaurantRows.length === 0) {
    return places.map((p) => ({ ...p, postCount: 0, latestPhoto: null, featured: false, featuredUntil: null }));
  }

  const rowByPlaceId = new Map(restaurantRows.map((r) => [r.placeId, r]));
  const restaurantIds = restaurantRows.map((r) => r.id);

  const [counts, latest] = await Promise.all([
    db
      .select({ restaurantId: posts.restaurantId, count: sql<number>`count(*)` })
      .from(posts)
      .where(inArray(posts.restaurantId, restaurantIds))
      .groupBy(posts.restaurantId),
    db
      .selectDistinctOn([posts.restaurantId], { restaurantId: posts.restaurantId, photos: posts.photos })
      .from(posts)
      .where(inArray(posts.restaurantId, restaurantIds))
      .orderBy(posts.restaurantId, desc(posts.createdAt)),
  ]);

  const countByRestaurantId = new Map(counts.map((c) => [c.restaurantId, Number(c.count)]));
  const photoByRestaurantId = new Map(latest.map((l) => [l.restaurantId, (l.photos as string[])[0] ?? null]));

  return places.map((p) => {
    const row = rowByPlaceId.get(p.placeId);
    return {
      ...p,
      postCount: row ? countByRestaurantId.get(row.id) ?? 0 : 0,
      latestPhoto: row ? photoByRestaurantId.get(row.id) ?? null : null,
      featured: row?.featured ?? false,
      featuredUntil: row?.featuredUntil?.toISOString() ?? null,
    };
  });
}

export async function searchRestaurantsNearbyMerged(params: {
  lat: number;
  lng: number;
  radiusM: number;
}): Promise<{ places: (PlaceWithPostInfo & { isFeatured: boolean })[]; busy: boolean }> {
  const [{ places: live, busy }, known] = await Promise.all([
    searchRestaurantsNearbyCached(params),
    getKnownRestaurantsNear(params.lat, params.lng, params.radiusM),
  ]);

  const byPlaceId = new Map(live.map((p) => [p.placeId, p]));
  for (const place of known) {
    if (!byPlaceId.has(place.placeId)) byPlaceId.set(place.placeId, place);
  }
  const withPostInfo = await attachPostInfo([...byPlaceId.values()]);
  const places = applyFeaturedPinning(withPostInfo);
  return { places, busy };
}

const MERGE_RADIUS_KM = 0.15; // ~150m

function normalizeName(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// Follows canonicalId pointers to the "winning" row for a restaurant that's
// been merged as a duplicate, so every caller ends up reading/writing the
// same place regardless of which near-duplicate OSM entry they arrived
// through.
async function resolveCanonicalRestaurant(row: typeof restaurants.$inferSelect) {
  const db = getDb();
  let current = row;
  const seen = new Set([current.id]);
  while (current.canonicalId && !seen.has(current.canonicalId)) {
    const next = await db.query.restaurants.findFirst({ where: eq(restaurants.id, current.canonicalId) });
    if (!next) break;
    seen.add(next.id);
    current = next;
  }
  return current;
}

// Looks for an existing, non-duplicate restaurant with the same (normalized)
// name within ~150m of this one — same physical place entered twice under
// different OSM ids (or re-synced with slightly different coordinates).
async function findMergeCandidate(name: string, lat: number, lng: number, excludeId: string) {
  const db = getDb();
  const degreeSpan = MERGE_RADIUS_KM / 111;
  const target = normalizeName(name);
  if (!target) return null;

  const nearby = await db.query.restaurants.findMany({
    where: and(
      isNull(restaurants.canonicalId),
      ne(restaurants.id, excludeId),
      gte(restaurants.lat, lat - degreeSpan),
      lte(restaurants.lat, lat + degreeSpan),
      gte(restaurants.lng, lng - degreeSpan),
      lte(restaurants.lng, lng + degreeSpan),
    ),
  });

  return (
    nearby.find(
      (r) => normalizeName(r.name) === target && haversineKm({ lat, lng }, { lat: r.lat, lng: r.lng }) <= MERGE_RADIUS_KM,
    ) ?? null
  );
}

// Merges a freshly created/synced restaurant row into an existing duplicate
// if one is found nearby, returning whichever row posts should be filed
// against from now on.
async function dedupeRestaurant(row: typeof restaurants.$inferSelect) {
  if (row.canonicalId) return resolveCanonicalRestaurant(row);

  const candidate = await findMergeCandidate(row.name, row.lat, row.lng, row.id);
  if (!candidate) return row;

  const db = getDb();
  const canonical = await resolveCanonicalRestaurant(candidate);
  await db.update(restaurants).set({ canonicalId: canonical.id }).where(eq(restaurants.id, row.id));
  return canonical;
}

export async function getOrCreateRestaurant(
  placeId: string,
  // Basic details the caller already has (e.g. from the search result whose
  // marker/row was clicked), used to create the row when the places provider
  // is slow or unreachable for this single place — otherwise a never-before-posted
  // restaurant 404s on a flaky lookup even though we had everything we
  // needed to show it.
  fallback?: Pick<PlaceSummary, "name" | "address" | "lat" | "lng"> & Partial<Pick<PlaceSummary, "primaryType" | "photoUrl">>,
) {
  const db = getDb();
  const existing = await db.query.restaurants.findFirst({ where: eq(restaurants.placeId, placeId) });

  const isStale = !existing || Date.now() - new Date(existing.lastSyncedAt).getTime() > ONE_DAY_MS;
  if (!isStale) return dedupeRestaurant(existing);

  let details;
  try {
    details = await getPlaceDetails(placeId);
  } catch {
    details = null;
  }
  if (!details) {
    if (existing) return dedupeRestaurant(existing);
    if (fallback) {
      const [created] = await db
        .insert(restaurants)
        .values({
          placeId,
          name: fallback.name,
          address: fallback.address,
          lat: fallback.lat,
          lng: fallback.lng,
          primaryType: fallback.primaryType ?? null,
          photoUrl: fallback.photoUrl ?? null,
        })
        .returning();
      return dedupeRestaurant(created);
    }
    return null;
  }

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
        // Don't let a provider with no diet-tag data (e.g. Foursquare) wipe
        // out diet tags this row already had from an earlier sync (e.g. OSM).
        dietTags: details.dietTags.length > 0 ? details.dietTags : (existing.dietTags as string[] | null) ?? [],
        lastSyncedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(restaurants.id, existing.id))
      .returning();
    return dedupeRestaurant(updated);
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
      dietTags: details.dietTags,
    })
    .returning();
  return dedupeRestaurant(created);
}

// All restaurant ids that collapse into this one once duplicates are
// merged: itself plus anything whose canonicalId points at it.
export async function getMergedRestaurantIds(restaurantId: string) {
  const db = getDb();
  const dupes = await db.query.restaurants.findMany({
    where: eq(restaurants.canonicalId, restaurantId),
    columns: { id: true },
  });
  return [restaurantId, ...dupes.map((d) => d.id)];
}

// A post is visible once `visibleAt` has passed ("post later" delays this)
// — except to its own author, who should still see their own scheduled
// posts wherever they'd otherwise appear.
function visibilityFilter(viewerId?: string | null) {
  const isVisible = lte(posts.visibleAt, new Date());
  return viewerId ? or(isVisible, eq(posts.userId, viewerId)) : isVisible;
}

export async function getPostsForRestaurant(restaurantId: string, viewerId?: string | null) {
  const db = getDb();
  const ids = await getMergedRestaurantIds(restaurantId);
  return db.query.posts.findMany({
    where: and(inArray(posts.restaurantId, ids), visibilityFilter(viewerId)),
    orderBy: desc(posts.createdAt),
    with: { user: true },
  });
}

export async function getPostsForUser(userId: string, viewerId?: string | null) {
  const db = getDb();
  return db.query.posts.findMany({
    where: and(eq(posts.userId, userId), visibilityFilter(viewerId)),
    orderBy: desc(posts.createdAt),
    with: { restaurant: true },
  });
}

export async function getPostCountForUser(userId: string) {
  const db = getDb();
  const [row] = await db.select({ count: sql<number>`count(*)` }).from(posts).where(eq(posts.userId, userId));
  return Number(row?.count ?? 0);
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
    db
      .select({ count: sql<number>`count(*)` })
      .from(follows)
      .where(and(eq(follows.followingId, userId), eq(follows.status, "accepted"))),
    db
      .select({ count: sql<number>`count(*)` })
      .from(follows)
      .where(and(eq(follows.followerId, userId), eq(follows.status, "accepted"))),
  ]);
  return { followers: Number(followers?.count ?? 0), following: Number(following?.count ?? 0) };
}

export async function getFollowersList(userId: string) {
  const db = getDb();
  const rows = await db.query.follows.findMany({
    where: and(eq(follows.followingId, userId), eq(follows.status, "accepted")),
    orderBy: desc(follows.createdAt),
    with: { follower: true },
  });
  return rows.map((r) => r.follower);
}

export async function getFollowingList(userId: string) {
  const db = getDb();
  const rows = await db.query.follows.findMany({
    where: and(eq(follows.followerId, userId), eq(follows.status, "accepted")),
    orderBy: desc(follows.createdAt),
    with: { following: true },
  });
  return rows.map((r) => r.following);
}

export async function isFollowing(followerId: string, followingId: string) {
  const db = getDb();
  const row = await db.query.follows.findFirst({
    where: and(eq(follows.followerId, followerId), eq(follows.followingId, followingId), eq(follows.status, "accepted")),
  });
  return !!row;
}

// "none" | "pending" (request sent, not yet accepted) | "accepted".
export async function getFollowStatus(followerId: string, followingId: string) {
  const db = getDb();
  const row = await db.query.follows.findFirst({
    where: and(eq(follows.followerId, followerId), eq(follows.followingId, followingId)),
  });
  return row?.status ?? "none";
}

export async function getPendingFollowRequests(userId: string) {
  const db = getDb();
  const rows = await db.query.follows.findMany({
    where: and(eq(follows.followingId, userId), eq(follows.status, "pending")),
    orderBy: desc(follows.createdAt),
    with: { follower: true },
  });
  return rows.map((r) => r.follower);
}

export async function getFollowingSet(followerId: string, targetIds: string[]) {
  if (targetIds.length === 0) return new Set<string>();
  const db = getDb();
  const rows = await db.query.follows.findMany({
    where: and(eq(follows.followerId, followerId), inArray(follows.followingId, targetIds), eq(follows.status, "accepted")),
  });
  return new Set(rows.map((r) => r.followingId));
}

// Ids to exclude from discovery surfaces (search, suggestions) — anyone
// blocked in either direction.
export async function getBlockedIds(userId: string) {
  const db = getDb();
  const rows = await db.query.blocks.findMany({
    where: or(eq(blocks.blockerId, userId), eq(blocks.blockedId, userId)),
  });
  const ids = new Set<string>();
  for (const r of rows) {
    ids.add(r.blockerId === userId ? r.blockedId : r.blockerId);
  }
  return ids;
}

export async function isBlocked(userId: string, otherUserId: string) {
  const db = getDb();
  const row = await db.query.blocks.findFirst({
    where: or(
      and(eq(blocks.blockerId, userId), eq(blocks.blockedId, otherUserId)),
      and(eq(blocks.blockerId, otherUserId), eq(blocks.blockedId, userId)),
    ),
  });
  return !!row;
}

export async function getFeedForUser(userId: string, limit = 30) {
  const db = getDb();
  const followed = await db.query.follows.findMany({
    where: and(eq(follows.followerId, userId), eq(follows.status, "accepted")),
  });
  const followedIds = followed.map((f) => f.followingId);
  if (followedIds.length === 0) return [];

  return db.query.posts.findMany({
    where: and(inArray(posts.userId, followedIds), lte(posts.visibleAt, new Date())),
    orderBy: desc(posts.createdAt),
    limit,
    with: { user: true, restaurant: true },
  });
}

export async function getTrendingNearby(limit = 20, viewerId?: string | null) {
  const db = getDb();
  const excludeIds = viewerId ? await getBlockedIds(viewerId) : new Set<string>();

  const rows = await db.query.posts.findMany({
    where: lte(posts.visibleAt, new Date()),
    orderBy: desc(posts.createdAt),
    limit: limit + excludeIds.size,
    with: { user: true, restaurant: true },
  });
  return rows.filter((p) => !excludeIds.has(p.userId)).slice(0, limit);
}

export async function searchUsers(query: string, excludeUserId?: string, limit = 20) {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const db = getDb();
  const pattern = `%${trimmed}%`;
  const blockedIds = excludeUserId ? await getBlockedIds(excludeUserId) : new Set<string>();

  const rows = await db.query.users.findMany({
    where: and(
      or(ilike(users.name, pattern), ilike(users.username, pattern)),
      excludeUserId ? ne(users.id, excludeUserId) : undefined,
    ),
    limit: limit + blockedIds.size,
  });
  return rows.filter((u) => !blockedIds.has(u.id)).slice(0, limit);
}

// Suggests people to follow, scored by two signals: mutual connections
// (people already-followed people follow, weighted higher since that's a
// stronger social signal) and co-diners (people who've posted at the same
// restaurants the viewer has, weighted lower — shared taste, not necessarily
// a relationship). Falls back to the most-followed users overall so a
// brand-new account with no follows/posts still sees suggestions.
const MUTUAL_WEIGHT = 2;
const CO_DINER_WEIGHT = 1;
const POPULAR_FALLBACK_WEIGHT = 0.1;

export async function getSuggestedUsers(userId: string, limit = 10) {
  const db = getDb();

  const [followingRows, blockedIds] = await Promise.all([
    db.query.follows.findMany({ where: eq(follows.followerId, userId) }),
    getBlockedIds(userId),
  ]);
  const followingIds = followingRows.map((f) => f.followingId);
  const excludeIds = [...followingIds, userId, ...blockedIds];

  const myRestaurantRows = await db
    .selectDistinct({ restaurantId: posts.restaurantId })
    .from(posts)
    .where(eq(posts.userId, userId));
  const myRestaurantIds = myRestaurantRows.map((r) => r.restaurantId);

  const scores = new Map<string, number>();

  if (followingIds.length > 0) {
    const mutuals = await db
      .select({ id: follows.followingId, count: sql<number>`count(*)` })
      .from(follows)
      .where(and(inArray(follows.followerId, followingIds), notInArray(follows.followingId, excludeIds)))
      .groupBy(follows.followingId);
    for (const m of mutuals) scores.set(m.id, (scores.get(m.id) ?? 0) + Number(m.count) * MUTUAL_WEIGHT);
  }

  if (myRestaurantIds.length > 0) {
    const coDiners = await db
      .select({ id: posts.userId, count: sql<number>`count(distinct ${posts.restaurantId})` })
      .from(posts)
      .where(and(inArray(posts.restaurantId, myRestaurantIds), notInArray(posts.userId, excludeIds)))
      .groupBy(posts.userId);
    for (const c of coDiners) scores.set(c.id, (scores.get(c.id) ?? 0) + Number(c.count) * CO_DINER_WEIGHT);
  }

  if (scores.size < limit) {
    const popular = await db
      .select({ id: follows.followingId, count: sql<number>`count(*)` })
      .from(follows)
      .where(notInArray(follows.followingId, excludeIds))
      .groupBy(follows.followingId)
      .orderBy(desc(sql`count(*)`))
      .limit(limit);
    for (const p of popular) {
      if (!scores.has(p.id)) scores.set(p.id, Number(p.count) * POPULAR_FALLBACK_WEIGHT);
    }
  }

  if (scores.size === 0) return [];

  const candidateUsers = await db.query.users.findMany({ where: inArray(users.id, [...scores.keys()]) });
  return candidateUsers
    .map((user) => ({ user, score: scores.get(user.id) ?? 0 }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((row) => row.user);
}

export type PostEngagement = { likeCount: number; commentCount: number; liked: boolean };

// Batched like/comment counts (+ whether the viewer liked each) for a list
// of posts — one query per signal instead of N, used by any post list (feed,
// restaurant page, profile grid detail).
export async function getEngagementForPosts(postIds: string[], viewerId?: string | null): Promise<Map<string, PostEngagement>> {
  const result = new Map<string, PostEngagement>();
  if (postIds.length === 0) return result;

  const [likeCounts, commentCounts, myLikes] = await Promise.all([
    getDb()
      .select({ postId: likes.postId, count: sql<number>`count(*)` })
      .from(likes)
      .where(inArray(likes.postId, postIds))
      .groupBy(likes.postId),
    getDb()
      .select({ postId: comments.postId, count: sql<number>`count(*)` })
      .from(comments)
      .where(inArray(comments.postId, postIds))
      .groupBy(comments.postId),
    viewerId
      ? getDb().query.likes.findMany({ where: and(inArray(likes.postId, postIds), eq(likes.userId, viewerId)) })
      : Promise.resolve([]),
  ]);

  const likedSet = new Set(myLikes.map((l) => l.postId));
  const likeCountMap = new Map(likeCounts.map((l) => [l.postId, Number(l.count)]));
  const commentCountMap = new Map(commentCounts.map((c) => [c.postId, Number(c.count)]));

  for (const postId of postIds) {
    result.set(postId, {
      likeCount: likeCountMap.get(postId) ?? 0,
      commentCount: commentCountMap.get(postId) ?? 0,
      liked: likedSet.has(postId),
    });
  }
  return result;
}

// saves rows are only ever readable by their own owner (see the RLS policy
// on the saves table), so these go through withUserContext rather than the
// plain client.
export async function isRestaurantSaved(userId: string, restaurantId: string) {
  return withUserContext(userId, async (tx) => {
    const row = await tx.query.saves.findFirst({
      where: and(eq(saves.userId, userId), eq(saves.restaurantId, restaurantId)),
    });
    return !!row;
  });
}

export async function getSavedRestaurantsForUser(userId: string) {
  return withUserContext(userId, async (tx) => {
    const rows = await tx.query.saves.findMany({
      where: eq(saves.userId, userId),
      orderBy: (s, { desc }) => desc(s.createdAt),
      with: { restaurant: true },
    });
    return rows.map((r) => r.restaurant);
  });
}

export async function getTagsForPosts(postIds: string[]) {
  const result = new Map<string, { name: string; username: string }[]>();
  if (postIds.length === 0) return result;
  const db = getDb();
  const rows = await db.query.postTags.findMany({ where: inArray(postTags.postId, postIds), with: { taggedUser: true } });
  for (const row of rows) {
    const list = result.get(row.postId) ?? [];
    list.push({ name: row.taggedUser.name, username: row.taggedUser.username });
    result.set(row.postId, list);
  }
  return result;
}

export async function getSavedRestaurantIdSet(userId: string, restaurantIds: string[]) {
  if (restaurantIds.length === 0) return new Set<string>();
  return withUserContext(userId, async (tx) => {
    const rows = await tx.query.saves.findMany({
      where: and(eq(saves.userId, userId), inArray(saves.restaurantId, restaurantIds)),
    });
    return new Set(rows.map((r) => r.restaurantId));
  });
}

// People the viewer follows who've posted at any of these (merged) restaurant
// ids — shown on a restaurant page as "friends who've been here".
export async function getFriendsWhoVisited(restaurantIds: string[], viewerId: string, limit = 6) {
  if (restaurantIds.length === 0) return [];
  const db = getDb();
  const followedRows = await db.query.follows.findMany({ where: eq(follows.followerId, viewerId) });
  const followedIds = followedRows.map((f) => f.followingId);
  if (followedIds.length === 0) return [];

  const rows = await db.query.posts.findMany({
    where: and(inArray(posts.restaurantId, restaurantIds), inArray(posts.userId, followedIds)),
    with: { user: true },
    limit: 50,
  });

  const seen = new Map<string, (typeof rows)[number]["user"]>();
  for (const row of rows) {
    if (!seen.has(row.user.id)) seen.set(row.user.id, row.user);
  }
  return [...seen.values()].slice(0, limit);
}

export async function getAverageRating(restaurantIds: string[]) {
  if (restaurantIds.length === 0) return null;
  const db = getDb();
  const [row] = await db
    .select({ avg: sql<number>`avg(${posts.rating})`, count: sql<number>`count(*)` })
    .from(posts)
    .where(inArray(posts.restaurantId, restaurantIds));
  if (!row || Number(row.count) === 0) return null;
  return { average: Number(row.avg), count: Number(row.count) };
}

export async function getNotificationsForUser(userId: string, limit = 50) {
  return withUserContext(userId, (tx) =>
    tx.query.notifications.findMany({
      where: eq(notifications.userId, userId),
      orderBy: desc(notifications.createdAt),
      limit,
      with: { actor: true, post: { with: { restaurant: true } } },
    }),
  );
}

export async function getUnreadNotificationCount(userId: string) {
  return withUserContext(userId, async (tx) => {
    const [row] = await tx
      .select({ count: sql<number>`count(*)` })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), eq(notifications.read, false)));
    return Number(row?.count ?? 0);
  });
}

export async function getBlockedUsers(userId: string) {
  const db = getDb();
  const rows = await db.query.blocks.findMany({ where: eq(blocks.blockerId, userId), with: { blocked: true } });
  return rows.map((r) => r.blocked);
}

// Reports/suggestions are only readable by their submitter or an admin (see
// their RLS policies) — withUserContext(adminId, ...) is what makes the
// "or admin" half of that policy evaluate true here.
export async function getAnalyticsSummary() {
  const db = getDb();
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [[userCount], [postCount], activeAuthors] = await Promise.all([
    db.select({ count: sql<number>`count(*)` }).from(users),
    db.select({ count: sql<number>`count(*)` }).from(posts),
    db
      .selectDistinct({ userId: posts.userId })
      .from(posts)
      .where(gte(posts.createdAt, sevenDaysAgo)),
  ]);

  const allUserIds = await db.select({ id: users.id }).from(users);
  let streaksKept = 0;
  for (const u of allUserIds) {
    const streak = await getStreak(u.id);
    if (streak.currentWeeks > 0) streaksKept++;
  }

  return {
    totalSignups: Number(userCount?.count ?? 0),
    totalPosts: Number(postCount?.count ?? 0),
    postsPerUser: Number(userCount?.count) > 0 ? Number(postCount.count) / Number(userCount.count) : 0,
    weeklyActiveUsers: activeAuthors.length,
    streaksKept,
  };
}

// Polled from /admin/analytics every few seconds for a "live" counter feed —
// kept cheap (count(*) + two small ordered selects) so frequent polling
// doesn't load the DB.
export async function getLiveAdminStats() {
  const db = getDb();
  const now = Date.now();
  const since24h = new Date(now - ONE_DAY_MS);
  const sinceHour = new Date(now - 60 * 60 * 1000);

  const [[userCount], [postCount], [signups24h], [posts24h], [signupsHour], [postsHour], recentSignups, recentPosts] =
    await Promise.all([
      db.select({ count: sql<number>`count(*)` }).from(users),
      db.select({ count: sql<number>`count(*)` }).from(posts),
      db.select({ count: sql<number>`count(*)` }).from(users).where(gte(users.createdAt, since24h)),
      db.select({ count: sql<number>`count(*)` }).from(posts).where(gte(posts.createdAt, since24h)),
      db.select({ count: sql<number>`count(*)` }).from(users).where(gte(users.createdAt, sinceHour)),
      db.select({ count: sql<number>`count(*)` }).from(posts).where(gte(posts.createdAt, sinceHour)),
      db.query.users.findMany({ orderBy: desc(users.createdAt), limit: 8 }),
      db.query.posts.findMany({ orderBy: desc(posts.createdAt), limit: 8, with: { user: true, restaurant: true } }),
    ]);

  return {
    totalSignups: Number(userCount?.count ?? 0),
    totalPosts: Number(postCount?.count ?? 0),
    signups24h: Number(signups24h?.count ?? 0),
    posts24h: Number(posts24h?.count ?? 0),
    signupsLastHour: Number(signupsHour?.count ?? 0),
    postsLastHour: Number(postsHour?.count ?? 0),
    recentSignups: recentSignups.map((u) => ({ id: u.id, name: u.name, username: u.username, createdAt: u.createdAt.toISOString() })),
    recentPosts: recentPosts.map((p) => ({
      id: p.id,
      name: p.user.name,
      username: p.user.username,
      restaurantName: p.restaurant.name,
      createdAt: p.createdAt.toISOString(),
    })),
  };
}

// Admin-only directory of every account — users is publicly readable
// (select-all RLS policy) so a plain getDb() read is fine here, same as the
// rest of this file's non-admin-scoped queries.
export async function getAllUsersForAdmin({
  query,
  page = 1,
  pageSize = 50,
}: { query?: string; page?: number; pageSize?: number } = {}) {
  const db = getDb();
  const trimmed = query?.trim();
  const where = trimmed
    ? or(ilike(users.name, `%${trimmed}%`), ilike(users.username, `%${trimmed}%`), ilike(users.email, `%${trimmed}%`))
    : undefined;

  const [rows, [countRow]] = await Promise.all([
    db.query.users.findMany({
      where,
      orderBy: desc(users.createdAt),
      limit: pageSize,
      offset: (page - 1) * pageSize,
    }),
    db
      .select({ count: sql<number>`count(*)` })
      .from(users)
      .where(where ?? sql`true`),
  ]);

  return { users: rows, total: Number(countRow?.count ?? 0), page, pageSize };
}

// Every account's id+email, for the admin broadcast tool (lib/actions/admin-actions.ts).
export async function getAllUserContactsForAdmin() {
  const db = getDb();
  return db.query.users.findMany({ columns: { id: true, email: true } });
}

export async function getPendingReports(adminId: string) {
  return withUserContext(adminId, (tx) =>
    tx.query.reports.findMany({
      where: eq(reports.status, "pending"),
      orderBy: desc(reports.createdAt),
      with: {
        reporter: true,
        reportedUser: true,
        reportedPost: { with: { user: true, restaurant: true } },
        reportedComment: { with: { user: true } },
      },
    }),
  );
}

export async function getPendingPlaceSuggestions(adminId: string) {
  return withUserContext(adminId, (tx) =>
    tx.query.placeSuggestions.findMany({
      where: eq(placeSuggestions.status, "pending"),
      orderBy: desc(placeSuggestions.createdAt),
      with: { submittedByUser: true, restaurant: true },
    }),
  );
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

const TAG_AFFINITY_WEIGHT = 3;
const MINUTE_LIKE_WEIGHT = 0.5;
const MINUTES_CANDIDATE_POOL = 300; // recent minutes scored in JS, same scale as getSuggestedUsers

export type MinuteEngagement = { likeCount: number; liked: boolean };

// Batched like counts (+ whether the viewer liked each) for a list of
// Minutes — same shape/purpose as getEngagementForPosts above.
export async function getEngagementForMinutes(minuteIds: string[], viewerId?: string | null): Promise<Map<string, MinuteEngagement>> {
  const result = new Map<string, MinuteEngagement>();
  if (minuteIds.length === 0) return result;

  const [likeCounts, myLikes] = await Promise.all([
    getDb()
      .select({ minuteId: minuteLikes.minuteId, count: sql<number>`count(*)` })
      .from(minuteLikes)
      .where(inArray(minuteLikes.minuteId, minuteIds))
      .groupBy(minuteLikes.minuteId),
    viewerId
      ? getDb().query.minuteLikes.findMany({ where: and(inArray(minuteLikes.minuteId, minuteIds), eq(minuteLikes.userId, viewerId)) })
      : Promise.resolve([]),
  ]);

  const likedSet = new Set(myLikes.map((l) => l.minuteId));
  const likeCountMap = new Map(likeCounts.map((l) => [l.minuteId, Number(l.count)]));

  for (const minuteId of minuteIds) {
    result.set(minuteId, { likeCount: likeCountMap.get(minuteId) ?? 0, liked: likedSet.has(minuteId) });
  }
  return result;
}

// "For you": a content-based ranking over a recent pool of Minutes, scored
// per viewer by overlap with the tags (cuisine/diet/hashtags) on Minutes
// they've liked before — same scores-Map-in-JS approach as
// getSuggestedUsers, which is the right scale for this app's data volume.
// A brand-new viewer with no like history gets a plain recency+popularity
// feed (the same pool, just without the affinity term), which doubles as
// the trending/cold-start case rather than needing a separate code path.
export async function getMinutesForYou(viewerId: string | null, limit = 15) {
  const db = getDb();
  const blockedIds = viewerId ? await getBlockedIds(viewerId) : new Set<string>();

  const pool = await db.query.minutes.findMany({
    orderBy: desc(minutes.createdAt),
    limit: MINUTES_CANDIDATE_POOL,
    with: { user: true, restaurant: true },
  });
  const candidates = pool.filter((m) => !blockedIds.has(m.userId));
  if (candidates.length === 0) return [];

  const candidateIds = candidates.map((m) => m.id);
  const [engagement, likedTagRows] = await Promise.all([
    getEngagementForMinutes(candidateIds, viewerId),
    viewerId
      ? db
          .select({ tags: minutes.tags })
          .from(minuteLikes)
          .innerJoin(minutes, eq(minuteLikes.minuteId, minutes.id))
          .where(eq(minuteLikes.userId, viewerId))
      : Promise.resolve([]),
  ]);

  const tagAffinity = new Map<string, number>();
  for (const row of likedTagRows) {
    for (const tag of (row.tags as string[]) ?? []) tagAffinity.set(tag, (tagAffinity.get(tag) ?? 0) + 1);
  }

  const now = Date.now();
  const scored = candidates.map((m) => {
    const likeCount = engagement.get(m.id)?.likeCount ?? 0;
    const tagScore = (m.tags as string[]).reduce((sum, t) => sum + (tagAffinity.get(t) ?? 0), 0) * TAG_AFFINITY_WEIGHT;
    const popularityScore = likeCount * MINUTE_LIKE_WEIGHT;
    // Halves every ~3 days so a well-liked clip doesn't dominate forever.
    const ageDays = (now - new Date(m.createdAt).getTime()) / (1000 * 60 * 60 * 24);
    const recencyScore = Math.pow(0.5, ageDays / 3) * 2;
    return { minute: m, score: tagScore + popularityScore + recencyScore };
  });

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ minute: m }) => ({
      id: m.id,
      videoUrl: m.videoUrl,
      thumbnailUrl: m.thumbnailUrl,
      caption: m.caption,
      createdAt: m.createdAt,
      user: {
        id: m.user.id,
        name: m.user.name,
        username: m.user.username,
        image: m.user.image,
        isVerifiedFounder: m.user.isVerifiedFounder,
      },
      restaurant: m.restaurant ? { id: m.restaurant.id, name: m.restaurant.name, placeId: m.restaurant.placeId } : null,
      engagement: engagement.get(m.id) ?? { likeCount: 0, liked: false },
    }));
}

// conversations/messages are participant-only (see their RLS policies), so
// every read here goes through withUserContext rather than plain getDb().
export async function getConversationsForUser(userId: string) {
  return withUserContext(userId, async (tx) => {
    const rows = await tx.query.conversations.findMany({
      where: or(eq(conversations.user1Id, userId), eq(conversations.user2Id, userId)),
      orderBy: desc(conversations.lastMessageAt),
      with: {
        user1: true,
        user2: true,
        messages: { orderBy: desc(messages.createdAt), limit: 1 },
      },
    });

    return Promise.all(
      rows.map(async (c) => {
        const other = c.user1Id === userId ? c.user2 : c.user1;
        const [unread] = await tx
          .select({ count: sql<number>`count(*)` })
          .from(messages)
          .where(and(eq(messages.conversationId, c.id), ne(messages.senderId, userId), isNull(messages.readAt)));
        return {
          id: c.id,
          otherUser: { id: other.id, name: other.name, username: other.username, image: other.image },
          lastMessage: c.messages[0] ? { body: c.messages[0].body, createdAt: c.messages[0].createdAt.toISOString() } : null,
          lastMessageAt: c.lastMessageAt.toISOString(),
          unreadCount: Number(unread?.count ?? 0),
        };
      }),
    );
  });
}

export async function getMessagesForConversation(conversationId: string, userId: string) {
  return withUserContext(userId, async (tx) => {
    const conversation = await tx.query.conversations.findFirst({
      where: eq(conversations.id, conversationId),
      with: { user1: true, user2: true },
    });
    if (!conversation || (conversation.user1Id !== userId && conversation.user2Id !== userId)) return null;

    const rows = await tx.query.messages.findMany({
      where: eq(messages.conversationId, conversationId),
      orderBy: (m, { asc }) => asc(m.createdAt),
    });

    const otherUser = conversation.user1Id === userId ? conversation.user2 : conversation.user1;
    return {
      otherUser: { id: otherUser.id, name: otherUser.name, username: otherUser.username, image: otherUser.image },
      messages: rows.map((m) => ({
        id: m.id,
        body: m.body,
        senderId: m.senderId,
        createdAt: m.createdAt.toISOString(),
      })),
    };
  });
}

export async function getUnreadMessageCount(userId: string) {
  return withUserContext(userId, async (tx) => {
    const [row] = await tx
      .select({ count: sql<number>`count(*)` })
      .from(messages)
      .innerJoin(conversations, eq(messages.conversationId, conversations.id))
      .where(
        and(
          or(eq(conversations.user1Id, userId), eq(conversations.user2Id, userId)),
          ne(messages.senderId, userId),
          isNull(messages.readAt),
        ),
      );
    return Number(row?.count ?? 0);
  });
}
