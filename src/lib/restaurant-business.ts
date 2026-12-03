import "server-only";
import { getDb } from "@/db";
import { withUserContext } from "@/db/rls";
import {
  restaurants,
  restaurantClaims,
  restaurantPayments,
  restaurantEvents,
  posts,
  users,
} from "@/db/schema";
import { and, desc, eq, gte, ilike, or, sql } from "drizzle-orm";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// Public landing page — only ever real numbers. A stat below its threshold
// is omitted entirely rather than shown small, per the "never show made-up
// or embarrassingly small numbers" requirement.
// ---------------------------------------------------------------------------
const MIN_USERS_TO_SHOW = 10;
const MIN_POSTS_TO_SHOW = 5;

export async function getRestaurantsLandingStats() {
  const db = getDb();
  const sevenDaysAgo = new Date(Date.now() - 7 * ONE_DAY_MS);

  const [[userCount], [postsThisWeek]] = await Promise.all([
    db.select({ count: sql<number>`count(*)` }).from(users),
    db.select({ count: sql<number>`count(*)` }).from(posts).where(gte(posts.createdAt, sevenDaysAgo)),
  ]);

  const totalUsers = Number(userCount?.count ?? 0);
  const weeklyPosts = Number(postsThisWeek?.count ?? 0);

  return {
    totalUsers: totalUsers >= MIN_USERS_TO_SHOW ? totalUsers : null,
    postsThisWeek: weeklyPosts >= MIN_POSTS_TO_SHOW ? weeklyPosts : null,
  };
}

// ---------------------------------------------------------------------------
// Claim flow
// ---------------------------------------------------------------------------
export async function searchClaimableRestaurants(query: string) {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const db = getDb();
  return db.query.restaurants.findMany({
    where: or(ilike(restaurants.name, `%${trimmed}%`), ilike(restaurants.address, `%${trimmed}%`)),
    orderBy: desc(restaurants.lastSyncedAt),
    limit: 10,
  });
}

export async function getRestaurantByPlaceId(placeId: string) {
  const db = getDb();
  return db.query.restaurants.findFirst({ where: eq(restaurants.placeId, placeId) });
}

export async function getActiveClaimForUser(userId: string) {
  return withUserContext(userId, (tx) =>
    tx.query.restaurantClaims.findFirst({
      where: and(eq(restaurantClaims.claimantId, userId), eq(restaurantClaims.status, "pending")),
      orderBy: desc(restaurantClaims.createdAt),
      with: { restaurant: true },
    }),
  );
}

// ---------------------------------------------------------------------------
// Owner dashboard
// ---------------------------------------------------------------------------
export async function getRestaurantForOwner(userId: string) {
  const db = getDb();
  return db.query.restaurants.findFirst({ where: eq(restaurants.ownerId, userId) });
}

export async function getRestaurantMetrics(restaurantId: string, days: number) {
  const db = getDb();
  const since = new Date(Date.now() - days * ONE_DAY_MS);

  const [[views], [scans], [postCount], latestPosts] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)` })
      .from(restaurantEvents)
      .where(and(eq(restaurantEvents.restaurantId, restaurantId), eq(restaurantEvents.type, "profile_view"), gte(restaurantEvents.createdAt, since))),
    db
      .select({ count: sql<number>`count(*)` })
      .from(restaurantEvents)
      .where(and(eq(restaurantEvents.restaurantId, restaurantId), eq(restaurantEvents.type, "qr_scan"), gte(restaurantEvents.createdAt, since))),
    db
      .select({ count: sql<number>`count(*)` })
      .from(posts)
      .where(and(eq(posts.restaurantId, restaurantId), gte(posts.createdAt, since))),
    db.query.posts.findMany({
      where: eq(posts.restaurantId, restaurantId),
      orderBy: desc(posts.createdAt),
      limit: 10,
      with: { user: true },
    }),
  ]);

  return {
    profileViews: Number(views?.count ?? 0),
    qrScans: Number(scans?.count ?? 0),
    postCount: Number(postCount?.count ?? 0),
    latestPosts: latestPosts.map((p) => ({
      id: p.id,
      rating: p.rating,
      caption: p.caption,
      dishName: p.dishName,
      photos: p.photos,
      createdAt: p.createdAt.toISOString(),
      user: { name: p.user.name, username: p.user.username, image: p.user.image },
    })),
  };
}

export async function recordRestaurantEvent(restaurantId: string, type: "profile_view" | "qr_scan") {
  const db = getDb();
  await db.insert(restaurantEvents).values({ restaurantId, type });
}

export async function getPaymentsForOwner(userId: string, restaurantId: string) {
  return withUserContext(userId, (tx) =>
    tx.query.restaurantPayments.findMany({
      where: eq(restaurantPayments.restaurantId, restaurantId),
      orderBy: desc(restaurantPayments.createdAt),
    }),
  );
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------
export async function getPendingRestaurantClaims(adminId: string) {
  return withUserContext(adminId, (tx) =>
    tx.query.restaurantClaims.findMany({
      where: eq(restaurantClaims.status, "pending"),
      orderBy: desc(restaurantClaims.createdAt),
      with: { restaurant: true, claimant: true },
    }),
  );
}

export async function getPendingRestaurantPayments(adminId: string) {
  return withUserContext(adminId, (tx) =>
    tx.query.restaurantPayments.findMany({
      where: eq(restaurantPayments.status, "pending"),
      orderBy: desc(restaurantPayments.createdAt),
      with: { restaurant: true, submitter: true },
    }),
  );
}

export async function getActiveFeaturedRestaurants(adminId: string) {
  return withUserContext(adminId, (tx) =>
    tx.query.restaurants.findMany({
      where: eq(restaurants.featured, true),
      orderBy: desc(restaurants.featuredUntil),
    }),
  );
}

export async function getRestaurantRevenueThisMonth(adminId: string) {
  return withUserContext(adminId, async (tx) => {
    const startOfMonth = new Date();
    startOfMonth.setUTCDate(1);
    startOfMonth.setUTCHours(0, 0, 0, 0);

    const [row] = await tx
      .select({ total: sql<number>`coalesce(sum(${restaurantPayments.amountCents}), 0)` })
      .from(restaurantPayments)
      .where(and(eq(restaurantPayments.status, "confirmed"), gte(restaurantPayments.confirmedAt, startOfMonth)));
    return Number(row?.total ?? 0);
  });
}

export async function getRestaurantsClaimedCount() {
  const db = getDb();
  const [row] = await db.select({ count: sql<number>`count(*)` }).from(restaurants).where(eq(restaurants.claimStatus, "claimed"));
  return Number(row?.count ?? 0);
}

export async function getFeaturedActiveCount() {
  const db = getDb();
  const [row] = await db.select({ count: sql<number>`count(*)` }).from(restaurants).where(eq(restaurants.featured, true));
  return Number(row?.count ?? 0);
}

// ---------------------------------------------------------------------------
// Featured pinning for map/search — max 3, fairly rotated day-to-day among
// all currently-active-featured candidates in the result set, never
// affecting rating/review/feed order (only where they sit in this one list).
// ---------------------------------------------------------------------------
const MAX_FEATURED_SHOWN = 3;

function dailyRotationKey(id: string): number {
  // Deterministic per (restaurant, day) so the same 3 don't always win, but
  // it doesn't reshuffle on every request either.
  const day = new Date().toISOString().slice(0, 10);
  const input = `${id}:${day}`;
  let hash = 0;
  for (let i = 0; i < input.length; i++) hash = (hash * 31 + input.charCodeAt(i)) | 0;
  return hash;
}

export function applyFeaturedPinning<T extends { placeId: string; featured?: boolean; featuredUntil?: string | Date | null }>(
  places: T[],
): (T & { isFeatured: boolean })[] {
  const now = Date.now();
  const isActive = (p: T) => !!p.featured && !!p.featuredUntil && new Date(p.featuredUntil).getTime() > now;

  const featured = places.filter(isActive).sort((a, b) => dailyRotationKey(a.placeId) - dailyRotationKey(b.placeId));
  const shown = new Set(featured.slice(0, MAX_FEATURED_SHOWN).map((p) => p.placeId));

  const pinned = places.filter((p) => shown.has(p.placeId)).map((p) => ({ ...p, isFeatured: true }));
  const rest = places.filter((p) => !shown.has(p.placeId)).map((p) => ({ ...p, isFeatured: false }));
  return [...pinned, ...rest];
}
