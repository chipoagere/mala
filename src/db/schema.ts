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
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const claimStatusEnum = ["unclaimed", "pending", "claimed"] as const;
export type ClaimStatus = (typeof claimStatusEnum)[number];

export const suggestionTypeEnum = ["new_place", "correction"] as const;
export type SuggestionType = (typeof suggestionTypeEnum)[number];

export const suggestionStatusEnum = ["pending", "reviewed", "dismissed"] as const;
export type SuggestionStatus = (typeof suggestionStatusEnum)[number];

export const notificationTypeEnum = ["follow", "follow_request", "like", "comment", "tag", "streak_risk"] as const;
export type NotificationType = (typeof notificationTypeEnum)[number];

export const followStatusEnum = ["pending", "accepted"] as const;
export type FollowStatus = (typeof followStatusEnum)[number];

export const reportTargetTypeEnum = ["user", "post", "comment"] as const;
export type ReportTargetType = (typeof reportTargetTypeEnum)[number];

export const reportStatusEnum = ["pending", "resolved", "dismissed"] as const;
export type ReportStatus = (typeof reportStatusEnum)[number];

export const users = pgTable("users", {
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
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const restaurants = pgTable("restaurants", {
  id: uuid("id").primaryKey().defaultRandom(),
  placeId: text("place_id").notNull().unique(),
  name: text("name").notNull(),
  address: text("address").notNull(),
  lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(),
  primaryType: text("primary_type"),
  photoUrl: text("photo_url"),
  city: text("city").notNull().default("Harare"),
  raw: jsonb("raw"),
  lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }).notNull().defaultNow(),

  // Points at the "winning" row when this restaurant turned out to be a
  // duplicate of one already in the DB (same name, ~same spot) — see
  // lib/queries.ts resolveCanonicalRestaurant. Posts always end up filed
  // against the canonical row so duplicates never fragment a place's history.
  canonicalId: uuid("canonical_id").references((): AnyPgColumn => restaurants.id, { onDelete: "set null" }),

  // Hooks for later features — cheap to carry now, not acted on yet.
  ownerId: uuid("owner_id").references(() => users.id, { onDelete: "set null" }),
  claimStatus: text("claim_status", { enum: claimStatusEnum }).notNull().default("unclaimed"),
  featured: boolean("featured").notNull().default(false),
  featuredUntil: timestamp("featured_until", { withTimezone: true }),

  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const posts = pgTable("posts", {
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

  // Hook for later paid-promotion feature.
  promoted: boolean("promoted").notNull().default(false),
  promotedUntil: timestamp("promoted_until", { withTimezone: true }),

  // "Post now" vs "post later": defaults to createdAt (post now), or a future
  // time the author chose so the post doesn't appear — anywhere — until
  // after they've actually left, without changing when it was created.
  visibleAt: timestamp("visible_at", { withTimezone: true }).notNull().defaultNow(),

  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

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
  (t) => [uniqueIndex("follows_follower_following_idx").on(t.followerId, t.followingId)],
);

// Caches nearby-search results from the (slow, public) OSM Overpass API by a
// rounded lat/lng grid cell, so most map pans hit Postgres instead of Overpass.
export const placeSearchCache = pgTable("place_search_cache", {
  gridKey: text("grid_key").primaryKey(),
  places: jsonb("places").notNull(),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
});

// User-submitted "this place is missing" / "this is wrong" reports. We never
// write back to OSM directly (no editor account) — these just queue up for
// manual review (see the admin reports page).
export const placeSuggestions = pgTable("place_suggestions", {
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
});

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
  (t) => [uniqueIndex("likes_post_user_idx").on(t.postId, t.userId)],
);

export const comments = pgTable("comments", {
  id: uuid("id").primaryKey().defaultRandom(),
  postId: uuid("post_id")
    .notNull()
    .references(() => posts.id, { onDelete: "cascade" }),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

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
  (t) => [uniqueIndex("saves_user_restaurant_idx").on(t.userId, t.restaurantId)],
);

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
  (t) => [uniqueIndex("post_tags_post_user_idx").on(t.postId, t.taggedUserId)],
);

export const notifications = pgTable("notifications", {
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
  read: boolean("read").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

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
  (t) => [uniqueIndex("blocks_blocker_blocked_idx").on(t.blockerId, t.blockedId)],
);

// Polymorphic-by-column rather than a generic (type, id) pair, so the right
// foreign key still enforces referential integrity for whichever one of
// these a given report is about.
export const reports = pgTable("reports", {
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
});

export const usersRelations = relations(users, ({ many }) => ({
  posts: many(posts),
  restaurantsOwned: many(restaurants),
}));

export const restaurantsRelations = relations(restaurants, ({ many, one }) => ({
  posts: many(posts),
  canonical: one(restaurants, { fields: [restaurants.canonicalId], references: [restaurants.id] }),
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
