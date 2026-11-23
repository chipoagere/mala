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

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: text("name").notNull(),
  username: text("username").notNull().unique(),
  image: text("image"),
  bio: text("bio"),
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

export const usersRelations = relations(users, ({ many }) => ({
  posts: many(posts),
  restaurantsOwned: many(restaurants),
}));

export const restaurantsRelations = relations(restaurants, ({ many, one }) => ({
  posts: many(posts),
  canonical: one(restaurants, { fields: [restaurants.canonicalId], references: [restaurants.id] }),
}));

export const postsRelations = relations(posts, ({ one }) => ({
  user: one(users, { fields: [posts.userId], references: [users.id] }),
  restaurant: one(restaurants, { fields: [posts.restaurantId], references: [restaurants.id] }),
}));

export const followsRelations = relations(follows, ({ one }) => ({
  follower: one(users, { fields: [follows.followerId], references: [users.id] }),
  following: one(users, { fields: [follows.followingId], references: [users.id] }),
}));
