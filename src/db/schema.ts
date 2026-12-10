import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  doublePrecision,
  uniqueIndex,
  pgPolicy,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";

// Row-level security helper: the signed-in user's id, set per-transaction by
// lib/db/rls.ts's withUserContext. NULL for queries made without a session
// (anonymous reads, sign-up) — comparisons against NULL are false, which is
// the right default for every write policy below.
const currentUserId = sql`current_setting('app.user_id', true)::uuid`;
// Raw table/column names (not drizzle column refs) so this can be defined
// before `users` below without a circular reference.
const isCurrentUserAdmin = sql`exists (select 1 from users u where u.id = ${currentUserId} and u.is_admin)`;

export const claimStatusEnum = ["unclaimed", "pending", "claimed"] as const;
export type ClaimStatus = (typeof claimStatusEnum)[number];

export const suggestionTypeEnum = ["new_place", "correction"] as const;
export type SuggestionType = (typeof suggestionTypeEnum)[number];

export const suggestionStatusEnum = ["pending", "reviewed", "dismissed"] as const;
export type SuggestionStatus = (typeof suggestionStatusEnum)[number];

export const notificationTypeEnum = [
  "follow",
  "follow_request",
  "like",
  "comment",
  "tag",
  "mention",
  "streak_risk",
  "featured_expiring",
  "broadcast",
] as const;
export type NotificationType = (typeof notificationTypeEnum)[number];

export const followStatusEnum = ["pending", "accepted"] as const;
export type FollowStatus = (typeof followStatusEnum)[number];

export const reportTargetTypeEnum = ["user", "post", "comment"] as const;
export type ReportTargetType = (typeof reportTargetTypeEnum)[number];

export const reportStatusEnum = ["pending", "resolved", "dismissed"] as const;
export type ReportStatus = (typeof reportStatusEnum)[number];

export const claimRoleEnum = ["owner", "manager", "staff"] as const;
export type ClaimRole = (typeof claimRoleEnum)[number];

// Review outcome for a single claim submission — distinct from restaurants.claimStatus
// (which tracks the restaurant's own unclaimed/pending/claimed state).
export const claimReviewStatusEnum = ["pending", "approved", "rejected"] as const;
export type ClaimReviewStatus = (typeof claimReviewStatusEnum)[number];

// Manual only for now (EcoCash/bank transfer, confirmed by an admin) — no
// card processor wired up.
export const paymentMethodEnum = ["manual"] as const;
export type PaymentMethod = (typeof paymentMethodEnum)[number];

export const paymentStatusEnum = ["pending", "confirmed", "rejected"] as const;
export type PaymentStatus = (typeof paymentStatusEnum)[number];

export const restaurantEventTypeEnum = ["profile_view", "qr_scan"] as const;
export type RestaurantEventType = (typeof restaurantEventTypeEnum)[number];

// Attribution for stock media pulled in by scripts/seed-demo.ts (currently
// always Pexels). Null for every real user upload — only demo content ever
// sets this, and the post/minute detail views show it as a small credit line.
export type MediaCredit = { photographer: string; photographerUrl: string; source: "Pexels" | "Openverse" };

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    name: text("name").notNull(),
    username: text("username").notNull().unique(),
    image: text("image"),
    bio: text("bio"),
    ageConfirmed: boolean("age_confirmed").notNull().default(false),
    onboardingCompletedAt: timestamp("onboarding_completed_at", { withTimezone: true }),
    isPrivate: boolean("is_private").notNull().default(false),
    isAdmin: boolean("is_admin").notNull().default(false),
    // Auto-granted at signup to @africau.edu emails — the founding cohort.
    isVerifiedFounder: boolean("is_verified_founder").notNull().default(false),
    // Flags an account created by scripts/seed-demo.ts for a product demo
    // recording — never set by any user-facing flow. Lets
    // scripts/seed-demo-remove.ts find and fully delete everything it made.
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Profiles are public (search, profile pages); sign-up has no session
    // yet so insert is open — email/username uniqueness is what guards it.
    pgPolicy("users_select_all", { for: "select", using: sql`true` }),
    pgPolicy("users_insert_signup", { for: "insert", withCheck: sql`true` }),
    pgPolicy("users_update_own", { for: "update", using: sql`${t.id} = ${currentUserId}`, withCheck: sql`${t.id} = ${currentUserId}` }),
    // Lets an admin update another account (e.g. granting/revoking admin —
    // see setUserAdmin in admin-actions.ts), matching the same
    // isCurrentUserAdmin pattern already used for posts/reports/claims/etc.
    pgPolicy("users_update_admin", { for: "update", using: isCurrentUserAdmin, withCheck: isCurrentUserAdmin }),
    pgPolicy("users_delete_own", { for: "delete", using: sql`${t.id} = ${currentUserId}` }),
  ],
).enableRLS();

export const restaurants = pgTable("restaurants", {
  id: uuid("id").primaryKey().defaultRandom(),
  placeId: text("place_id").notNull().unique(),
  name: text("name").notNull(),
  address: text("address").notNull(),
  lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(),
  primaryType: text("primary_type"),
  photoUrl: text("photo_url"),
  // Diet tags OSM actually has for this place (see DIET_TAGS in lib/places.ts)
  // — never inferred/guessed, so an empty array means "not tagged," not "no."
  dietTags: jsonb("diet_tags").$type<string[]>().notNull().default([]),
  // Nothing currently populates this (no code reads it either) — it used to
  // default to "Harare" for every restaurant worldwide, which was simply
  // wrong. Left nullable rather than guessing a value from lat/lng.
  city: text("city"),
  raw: jsonb("raw"),
  lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }).notNull().defaultNow(),

  // Points at the "winning" row when this restaurant turned out to be a
  // duplicate of one already in the DB (same name, ~same spot) — see
  // lib/queries.ts resolveCanonicalRestaurant. Posts always end up filed
  // against the canonical row so duplicates never fragment a place's history.
  canonicalId: uuid("canonical_id").references((): AnyPgColumn => restaurants.id, { onDelete: "set null" }),

  // Set once a claim is approved (see restaurant-actions.ts) — the only
  // account allowed to edit the owner-editable fields below.
  ownerId: uuid("owner_id").references(() => users.id, { onDelete: "set null" }),
  claimStatus: text("claim_status", { enum: claimStatusEnum }).notNull().default("unclaimed"),
  featured: boolean("featured").notNull().default(false),
  featuredUntil: timestamp("featured_until", { withTimezone: true }),
  // Set when the 5-days-before-expiry reminder notification fires, so the
  // daily cron (api/cron/featured-expiry) never sends it twice for one period.
  featuredReminderSentAt: timestamp("featured_reminder_sent_at", { withTimezone: true }),

  // Owner-editable "For restaurants" profile fields — all optional, all
  // self-reported by the claimed owner, never inferred. Kept separate from
  // the auto-synced fields above (name/address/dietTags/photoUrl) so a
  // places-API resync can never clobber what an owner typed in.
  ownerDescription: text("owner_description"),
  ownerHours: jsonb("owner_hours").$type<Record<string, string>>(),
  ownerMenuUrl: text("owner_menu_url"),
  ownerWhatsapp: text("owner_whatsapp"),
  // Owner-confirmed diet info, distinct from the OSM-sourced `dietTags`
  // above — never merged together, so a restaurant page can show "per OSM"
  // vs "confirmed by the owner" without either silently overwriting the other.
  ownerDietTags: jsonb("owner_diet_tags").$type<string[]>().notNull().default([]),
  ownerPhotos: jsonb("owner_photos").$type<string[]>().notNull().default([]),

  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const posts = pgTable(
  "posts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    restaurantId: uuid("restaurant_id")
      .notNull()
      .references(() => restaurants.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    caption: text("caption"),
    dishName: text("dish_name"),
    rating: integer("rating").notNull(),
    photos: jsonb("photos").$type<string[]>().notNull().default([]),
    // Set only by scripts/seed-demo.ts, for a photo it pulled from Pexels —
    // see MediaCredit above.
    credit: jsonb("credit").$type<MediaCredit | null>(),

    // Hook for later paid-promotion feature.
    promoted: boolean("promoted").notNull().default(false),
    promotedUntil: timestamp("promoted_until", { withTimezone: true }),

    // "Post now" vs "post later": defaults to createdAt (post now), or a future
    // time the author chose so the post doesn't appear — anywhere — until
    // after they've actually left, without changing when it was created.
    visibleAt: timestamp("visible_at", { withTimezone: true }).notNull().defaultNow(),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    pgPolicy("posts_select_all", { for: "select", using: sql`true` }),
    pgPolicy("posts_insert_own", { for: "insert", withCheck: sql`${t.userId} = ${currentUserId}` }),
    pgPolicy("posts_update_own", { for: "update", using: sql`${t.userId} = ${currentUserId}`, withCheck: sql`${t.userId} = ${currentUserId}` }),
    // Owner can always delete their own post; an admin can also remove one
    // that's been reported (see admin-actions.ts resolveReport).
    pgPolicy("posts_delete_own_or_admin", { for: "delete", using: sql`${t.userId} = ${currentUserId} or ${isCurrentUserAdmin}` }),
  ],
).enableRLS();

export const follows = pgTable(
  "follows",
  {
    followerId: uuid("follower_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    followingId: uuid("following_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    // "accepted" immediately unless the target is private, in which case it
    // starts "pending" until they approve it (see follow-actions.ts).
    status: text("status", { enum: followStatusEnum }).notNull().default("accepted"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("follows_follower_following_idx").on(t.followerId, t.followingId),
    pgPolicy("follows_select_all", { for: "select", using: sql`true` }),
    pgPolicy("follows_insert_own", { for: "insert", withCheck: sql`${t.followerId} = ${currentUserId}` }),
    // Only the target of a follow (not the follower) can accept/change its
    // status — see acceptFollowRequest in follow-actions.ts.
    pgPolicy("follows_update_target", { for: "update", using: sql`${t.followingId} = ${currentUserId}`, withCheck: sql`${t.followingId} = ${currentUserId}` }),
    // Either side can end a follow: the follower unfollows/cancels a
    // request, the target removes a follower/declines a request.
    pgPolicy("follows_delete_either_side", { for: "delete", using: sql`${t.followerId} = ${currentUserId} or ${t.followingId} = ${currentUserId}` }),
  ],
).enableRLS();

export const eventTypeEnum = ["signup", "post_created"] as const;
export type EventType = (typeof eventTypeEnum)[number];

// Minimal, privacy-friendly product analytics — no third-party trackers, no
// per-user behavioral profile beyond "this user did X at time Y". Powers
// the admin analytics view (signups, posts/user, weekly active users,
// streaks kept). Not user-readable data, no RLS.
export const events = pgTable("events", {
  id: uuid("id").primaryKey().defaultRandom(),
  type: text("type", { enum: eventTypeEnum }).notNull(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Fixed-window request counters for rate limiting (posts, comments, follows,
// sign-ups, ...) — see lib/rate-limit.ts. Not user data, no RLS.
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull().defaultNow(),
});

// One-time tokens emailed by the "forgot password" flow (see
// lib/actions/auth-actions.ts). The token itself (not its hash) is the
// primary key — it's a 32-byte random value, never guessable, and this
// table only ever gets looked up by it, so there's nothing a hash would
// protect here that a long random token doesn't already. Not user-facing
// data, no RLS.
export const passwordResetTokens = pgTable("password_reset_tokens", {
  token: text("token").primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Caches nearby-search results from the Foursquare Places API by a rounded
// lat/lng grid cell, so most map pans hit Postgres instead of the API.
export const placeSearchCache = pgTable("place_search_cache", {
  gridKey: text("grid_key").primaryKey(),
  places: jsonb("places").notNull(),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
});

// User-submitted "this place is missing" / "this is wrong" reports. We never
// write back to OSM directly (no editor account) — these just queue up for
// manual review (see the admin reports page).
export const placeSuggestions = pgTable(
  "place_suggestions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: text("type", { enum: suggestionTypeEnum }).notNull(),
    restaurantId: uuid("restaurant_id").references(() => restaurants.id, { onDelete: "cascade" }),
    submittedBy: uuid("submitted_by")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name"),
    category: text("category"),
    note: text("note"),
    lat: doublePrecision("lat"),
    lng: doublePrecision("lng"),
    status: text("status", { enum: suggestionStatusEnum }).notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    pgPolicy("place_suggestions_select_own_or_admin", {
      for: "select",
      using: sql`${t.submittedBy} = ${currentUserId} or ${isCurrentUserAdmin}`,
    }),
    pgPolicy("place_suggestions_insert_own", { for: "insert", withCheck: sql`${t.submittedBy} = ${currentUserId}` }),
    pgPolicy("place_suggestions_update_admin", { for: "update", using: isCurrentUserAdmin, withCheck: isCurrentUserAdmin }),
  ],
).enableRLS();

export const placeSuggestionsRelations = relations(placeSuggestions, ({ one }) => ({
  submittedByUser: one(users, { fields: [placeSuggestions.submittedBy], references: [users.id] }),
  restaurant: one(restaurants, { fields: [placeSuggestions.restaurantId], references: [restaurants.id] }),
}));

export const likes = pgTable(
  "likes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("likes_post_user_idx").on(t.postId, t.userId),
    pgPolicy("likes_select_all", { for: "select", using: sql`true` }),
    pgPolicy("likes_insert_own", { for: "insert", withCheck: sql`${t.userId} = ${currentUserId}` }),
    pgPolicy("likes_delete_own", { for: "delete", using: sql`${t.userId} = ${currentUserId}` }),
  ],
).enableRLS();

export const comments = pgTable(
  "comments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    pgPolicy("comments_select_all", { for: "select", using: sql`true` }),
    pgPolicy("comments_insert_own", { for: "insert", withCheck: sql`${t.userId} = ${currentUserId}` }),
    // Owner can delete their own comment; an admin can also remove one
    // that's been reported (see admin-actions.ts resolveReport).
    pgPolicy("comments_delete_own_or_admin", { for: "delete", using: sql`${t.userId} = ${currentUserId} or ${isCurrentUserAdmin}` }),
  ],
).enableRLS();

// "Want to go" — saving a restaurant (reachable from its page or from any
// post filed against it) rather than saving the post itself.
export const saves = pgTable(
  "saves",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    restaurantId: uuid("restaurant_id")
      .notNull()
      .references(() => restaurants.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("saves_user_restaurant_idx").on(t.userId, t.restaurantId),
    pgPolicy("saves_select_own", { for: "select", using: sql`${t.userId} = ${currentUserId}` }),
    pgPolicy("saves_insert_own", { for: "insert", withCheck: sql`${t.userId} = ${currentUserId}` }),
    pgPolicy("saves_delete_own", { for: "delete", using: sql`${t.userId} = ${currentUserId}` }),
  ],
).enableRLS();

export const postTags = pgTable(
  "post_tags",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    taggedUserId: uuid("tagged_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("post_tags_post_user_idx").on(t.postId, t.taggedUserId),
    pgPolicy("post_tags_select_all", { for: "select", using: sql`true` }),
    // Only the post's own author can tag people in it.
    pgPolicy("post_tags_insert_post_owner", {
      for: "insert",
      withCheck: sql`exists (select 1 from posts p where p.id = ${t.postId} and p.user_id = ${currentUserId})`,
    }),
  ],
).enableRLS();

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Who sees this notification.
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type", { enum: notificationTypeEnum }).notNull(),
    // Who/what caused it — all nullable since which ones apply depends on type.
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "cascade" }),
    postId: uuid("post_id").references(() => posts.id, { onDelete: "cascade" }),
    commentId: uuid("comment_id").references(() => comments.id, { onDelete: "cascade" }),
    // Only set for type "broadcast" — an admin announcement has its own
    // free-text content instead of being rendered from actor/post/comment
    // like every other notification type.
    title: text("title"),
    body: text("body"),
    read: boolean("read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Only the recipient can see or mark-read their own notifications.
    pgPolicy("notifications_select_own", { for: "select", using: sql`${t.userId} = ${currentUserId}` }),
    // You can create a notification you're the actor behind (liking/
    // commenting/following/tagging someone notifies *them*, triggered by
    // *you*) — or a system one with no actor (e.g. the streak-risk cron).
    pgPolicy("notifications_insert_as_actor_or_system", {
      for: "insert",
      withCheck: sql`${t.actorId} = ${currentUserId} or ${t.actorId} is null`,
    }),
    pgPolicy("notifications_update_own", { for: "update", using: sql`${t.userId} = ${currentUserId}`, withCheck: sql`${t.userId} = ${currentUserId}` }),
  ],
).enableRLS();

export const blocks = pgTable(
  "blocks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    blockerId: uuid("blocker_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    blockedId: uuid("blocked_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("blocks_blocker_blocked_idx").on(t.blockerId, t.blockedId),
    // Readable broadly (used server-side to filter search/suggestions/feeds
    // both directions); only the blocker can create or remove their block.
    pgPolicy("blocks_select_all", { for: "select", using: sql`true` }),
    pgPolicy("blocks_insert_own", { for: "insert", withCheck: sql`${t.blockerId} = ${currentUserId}` }),
    pgPolicy("blocks_delete_own", { for: "delete", using: sql`${t.blockerId} = ${currentUserId}` }),
  ],
).enableRLS();

// Polymorphic-by-column rather than a generic (type, id) pair, so the right
// foreign key still enforces referential integrity for whichever one of
// these a given report is about.
export const reports = pgTable(
  "reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reporterId: uuid("reporter_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    targetType: text("target_type", { enum: reportTargetTypeEnum }).notNull(),
    reportedUserId: uuid("reported_user_id").references(() => users.id, { onDelete: "cascade" }),
    reportedPostId: uuid("reported_post_id").references(() => posts.id, { onDelete: "cascade" }),
    reportedCommentId: uuid("reported_comment_id").references(() => comments.id, { onDelete: "cascade" }),
    reason: text("reason").notNull(),
    status: text("status", { enum: reportStatusEnum }).notNull().default("pending"),
    resolvedBy: uuid("resolved_by").references(() => users.id, { onDelete: "set null" }),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    pgPolicy("reports_select_own_or_admin", { for: "select", using: sql`${t.reporterId} = ${currentUserId} or ${isCurrentUserAdmin}` }),
    pgPolicy("reports_insert_own", { for: "insert", withCheck: sql`${t.reporterId} = ${currentUserId}` }),
    pgPolicy("reports_update_admin", { for: "update", using: isCurrentUserAdmin, withCheck: isCurrentUserAdmin }),
  ],
).enableRLS();

// "Mala Minutes" — short-form vertical video posts, separate from the photo
// posts above (different shape: one video, optionally tied to a restaurant,
// surfaced in an endlessly-scrolling for-you feed rather than a post grid).
export const minutes = pgTable(
  "minutes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    // Nullable: a Minute doesn't have to be filed against a restaurant.
    restaurantId: uuid("restaurant_id").references(() => restaurants.id, { onDelete: "set null" }),
    videoUrl: text("video_url").notNull(),
    thumbnailUrl: text("thumbnail_url"),
    caption: text("caption"),
    // Cuisine/diet/hashtag tokens derived at creation time (see
    // lib/minutes.ts) — used only to rank "more like this" in the for-you
    // feed, never shown as a claim about the place itself.
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    // Set only by scripts/seed-demo.ts, for a video it pulled from Pexels —
    // see MediaCredit above.
    credit: jsonb("credit").$type<MediaCredit | null>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    pgPolicy("minutes_select_all", { for: "select", using: sql`true` }),
    pgPolicy("minutes_insert_own", { for: "insert", withCheck: sql`${t.userId} = ${currentUserId}` }),
    pgPolicy("minutes_delete_own", { for: "delete", using: sql`${t.userId} = ${currentUserId}` }),
  ],
).enableRLS();

export const minuteLikes = pgTable(
  "minute_likes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    minuteId: uuid("minute_id")
      .notNull()
      .references(() => minutes.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("minute_likes_minute_user_idx").on(t.minuteId, t.userId),
    pgPolicy("minute_likes_select_all", { for: "select", using: sql`true` }),
    pgPolicy("minute_likes_insert_own", { for: "insert", withCheck: sql`${t.userId} = ${currentUserId}` }),
    pgPolicy("minute_likes_delete_own", { for: "delete", using: sql`${t.userId} = ${currentUserId}` }),
  ],
).enableRLS();

export const minutesRelations = relations(minutes, ({ one, many }) => ({
  user: one(users, { fields: [minutes.userId], references: [users.id] }),
  restaurant: one(restaurants, { fields: [minutes.restaurantId], references: [restaurants.id] }),
  likes: many(minuteLikes),
}));

export const minuteLikesRelations = relations(minuteLikes, ({ one }) => ({
  minute: one(minutes, { fields: [minuteLikes.minuteId], references: [minutes.id] }),
  user: one(users, { fields: [minuteLikes.userId], references: [users.id] }),
}));

export const usersRelations = relations(users, ({ many }) => ({
  posts: many(posts),
  restaurantsOwned: many(restaurants),
}));

export const restaurantsRelations = relations(restaurants, ({ many, one }) => ({
  posts: many(posts),
  canonical: one(restaurants, { fields: [restaurants.canonicalId], references: [restaurants.id] }),
  owner: one(users, { fields: [restaurants.ownerId], references: [users.id] }),
  claims: many(restaurantClaims),
  payments: many(restaurantPayments),
}));

export const postsRelations = relations(posts, ({ one, many }) => ({
  user: one(users, { fields: [posts.userId], references: [users.id] }),
  restaurant: one(restaurants, { fields: [posts.restaurantId], references: [restaurants.id] }),
  likes: many(likes),
  comments: many(comments),
  tags: many(postTags),
}));

export const followsRelations = relations(follows, ({ one }) => ({
  follower: one(users, { fields: [follows.followerId], references: [users.id] }),
  following: one(users, { fields: [follows.followingId], references: [users.id] }),
}));

export const likesRelations = relations(likes, ({ one }) => ({
  post: one(posts, { fields: [likes.postId], references: [posts.id] }),
  user: one(users, { fields: [likes.userId], references: [users.id] }),
}));

export const commentsRelations = relations(comments, ({ one }) => ({
  post: one(posts, { fields: [comments.postId], references: [posts.id] }),
  user: one(users, { fields: [comments.userId], references: [users.id] }),
}));

export const savesRelations = relations(saves, ({ one }) => ({
  user: one(users, { fields: [saves.userId], references: [users.id] }),
  restaurant: one(restaurants, { fields: [saves.restaurantId], references: [restaurants.id] }),
}));

export const postTagsRelations = relations(postTags, ({ one }) => ({
  post: one(posts, { fields: [postTags.postId], references: [posts.id] }),
  taggedUser: one(users, { fields: [postTags.taggedUserId], references: [users.id] }),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(users, { fields: [notifications.userId], references: [users.id] }),
  actor: one(users, { fields: [notifications.actorId], references: [users.id] }),
  post: one(posts, { fields: [notifications.postId], references: [posts.id] }),
  comment: one(comments, { fields: [notifications.commentId], references: [comments.id] }),
}));

export const blocksRelations = relations(blocks, ({ one }) => ({
  blocker: one(users, { fields: [blocks.blockerId], references: [users.id] }),
  blocked: one(users, { fields: [blocks.blockedId], references: [users.id] }),
}));

export const reportsRelations = relations(reports, ({ one }) => ({
  reporter: one(users, { fields: [reports.reporterId], references: [users.id] }),
  reportedUser: one(users, { fields: [reports.reportedUserId], references: [users.id] }),
  reportedPost: one(posts, { fields: [reports.reportedPostId], references: [posts.id] }),
  reportedComment: one(comments, { fields: [reports.reportedCommentId], references: [comments.id] }),
}));

// One row per DM thread between two users. user1Id/user2Id are always
// stored with the smaller uuid first (see getOrCreateConversation) so the
// pair is unique regardless of who started it — "a,b" and "b,a" collapse to
// the same row.
export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    user1Id: uuid("user1_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    user2Id: uuid("user2_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lastMessageAt: timestamp("last_message_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("conversations_pair_idx").on(t.user1Id, t.user2Id),
    pgPolicy("conversations_select_participant", {
      for: "select",
      using: sql`${t.user1Id} = ${currentUserId} or ${t.user2Id} = ${currentUserId}`,
    }),
    pgPolicy("conversations_insert_participant", {
      for: "insert",
      withCheck: sql`${t.user1Id} = ${currentUserId} or ${t.user2Id} = ${currentUserId}`,
    }),
    // Only touched to bump lastMessageAt when a participant sends a message.
    pgPolicy("conversations_update_participant", {
      for: "update",
      using: sql`${t.user1Id} = ${currentUserId} or ${t.user2Id} = ${currentUserId}`,
      withCheck: sql`${t.user1Id} = ${currentUserId} or ${t.user2Id} = ${currentUserId}`,
    }),
  ],
).enableRLS();

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    senderId: uuid("sender_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    pgPolicy("messages_select_participant", {
      for: "select",
      using: sql`exists (select 1 from conversations c where c.id = ${t.conversationId} and (c.user1_id = ${currentUserId} or c.user2_id = ${currentUserId}))`,
    }),
    pgPolicy("messages_insert_own_as_participant", {
      for: "insert",
      withCheck: sql`${t.senderId} = ${currentUserId} and exists (select 1 from conversations c where c.id = ${t.conversationId} and (c.user1_id = ${currentUserId} or c.user2_id = ${currentUserId}))`,
    }),
    // Only used to mark the other participant's messages read.
    pgPolicy("messages_update_participant", {
      for: "update",
      using: sql`exists (select 1 from conversations c where c.id = ${t.conversationId} and (c.user1_id = ${currentUserId} or c.user2_id = ${currentUserId}))`,
      withCheck: sql`exists (select 1 from conversations c where c.id = ${t.conversationId} and (c.user1_id = ${currentUserId} or c.user2_id = ${currentUserId}))`,
    }),
  ],
).enableRLS();

export const conversationsRelations = relations(conversations, ({ one, many }) => ({
  user1: one(users, { fields: [conversations.user1Id], references: [users.id] }),
  user2: one(users, { fields: [conversations.user2Id], references: [users.id] }),
  messages: many(messages),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  conversation: one(conversations, { fields: [messages.conversationId], references: [conversations.id] }),
  sender: one(users, { fields: [messages.senderId], references: [users.id] }),
}));

// "For restaurants" — claim-your-listing submissions. The restaurant row
// itself already exists (via getOrCreateRestaurant) before a claim is filed;
// approving one sets restaurants.ownerId/claimStatus (see restaurant-actions.ts).
export const restaurantClaims = pgTable(
  "restaurant_claims",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    restaurantId: uuid("restaurant_id")
      .notNull()
      .references(() => restaurants.id, { onDelete: "cascade" }),
    claimantId: uuid("claimant_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    contactName: text("contact_name").notNull(),
    role: text("role", { enum: claimRoleEnum }).notNull(),
    phone: text("phone").notNull(),
    email: text("email").notNull(),
    instagram: text("instagram"),
    status: text("status", { enum: claimReviewStatusEnum }).notNull().default("pending"),
    // Admin-only note — why it was approved/rejected, or what still needs
    // manual follow-up (e.g. "second claim on an already-claimed place").
    note: text("note"),
    reviewedBy: uuid("reviewed_by").references(() => users.id, { onDelete: "set null" }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    // Outreach channel from a ?src= query param on the claim link (see
    // restaurant-link.ts) — lets the admin dashboard show which WhatsApp
    // broadcast/channel actually produced a claim.
    source: text("source"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    pgPolicy("restaurant_claims_select_own_or_admin", {
      for: "select",
      using: sql`${t.claimantId} = ${currentUserId} or ${isCurrentUserAdmin}`,
    }),
    pgPolicy("restaurant_claims_insert_own", { for: "insert", withCheck: sql`${t.claimantId} = ${currentUserId}` }),
    pgPolicy("restaurant_claims_update_admin", { for: "update", using: isCurrentUserAdmin, withCheck: isCurrentUserAdmin }),
  ],
).enableRLS();

// $20/month Featured, paid manually (EcoCash/bank transfer) and confirmed by
// an admin — see restaurant-payments-actions.ts. One row per billing period.
export const restaurantPayments = pgTable(
  "restaurant_payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    restaurantId: uuid("restaurant_id")
      .notNull()
      .references(() => restaurants.id, { onDelete: "cascade" }),
    submittedBy: uuid("submitted_by")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    method: text("method", { enum: paymentMethodEnum }).notNull().default("manual"),
    amountCents: integer("amount_cents").notNull().default(2000),
    reference: text("reference"),
    status: text("status", { enum: paymentStatusEnum }).notNull().default("pending"),
    // Set only once confirmed — the 30-day window this payment covers.
    periodStart: timestamp("period_start", { withTimezone: true }),
    periodEnd: timestamp("period_end", { withTimezone: true }),
    confirmedBy: uuid("confirmed_by").references(() => users.id, { onDelete: "set null" }),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    pgPolicy("restaurant_payments_select_owner_or_admin", {
      for: "select",
      using: sql`exists (select 1 from restaurants r where r.id = ${t.restaurantId} and r.owner_id = ${currentUserId}) or ${isCurrentUserAdmin}`,
    }),
    pgPolicy("restaurant_payments_insert_owner", {
      for: "insert",
      withCheck: sql`${t.submittedBy} = ${currentUserId} and exists (select 1 from restaurants r where r.id = ${t.restaurantId} and r.owner_id = ${currentUserId})`,
    }),
    pgPolicy("restaurant_payments_update_admin", { for: "update", using: isCurrentUserAdmin, withCheck: isCurrentUserAdmin }),
  ],
).enableRLS();

// Profile views and QR scans per restaurant — internal analytics only, no
// user data captured, same "no RLS needed" reasoning as `events` above.
export const restaurantEvents = pgTable("restaurant_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  restaurantId: uuid("restaurant_id")
    .notNull()
    .references(() => restaurants.id, { onDelete: "cascade" }),
  type: text("type", { enum: restaurantEventTypeEnum }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const restaurantClaimsRelations = relations(restaurantClaims, ({ one }) => ({
  restaurant: one(restaurants, { fields: [restaurantClaims.restaurantId], references: [restaurants.id] }),
  claimant: one(users, { fields: [restaurantClaims.claimantId], references: [users.id] }),
  reviewer: one(users, { fields: [restaurantClaims.reviewedBy], references: [users.id] }),
}));

export const restaurantPaymentsRelations = relations(restaurantPayments, ({ one }) => ({
  restaurant: one(restaurants, { fields: [restaurantPayments.restaurantId], references: [restaurants.id] }),
  submitter: one(users, { fields: [restaurantPayments.submittedBy], references: [users.id] }),
  confirmer: one(users, { fields: [restaurantPayments.confirmedBy], references: [users.id] }),
}));
