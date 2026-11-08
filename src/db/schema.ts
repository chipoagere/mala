import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  numeric,
  jsonb,
  doublePrecision,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const roleEnum = ["traveller", "restaurant", "staff"] as const;
export type Role = (typeof roleEnum)[number];

export const halalEnum = ["certified", "friendly", "none"] as const;
export type HalalAnswer = (typeof halalEnum)[number];

export const planEnum = ["free", "featured"] as const;
export type Plan = (typeof planEnum)[number];

export const listingStatusEnum = [
  "pending",
  "changes_requested",
  "approved",
  "rejected",
] as const;
export type ListingStatus = (typeof listingStatusEnum)[number];

export const vibeEnum = ["spicy", "comforting", "sharing"] as const;
export type Vibe = (typeof vibeEnum)[number];

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").unique(),
  passwordHash: text("password_hash"),
  name: text("name").notNull(),
  role: text("role", { enum: roleEnum }).notNull().default("traveller"),
  isGuest: boolean("is_guest").notNull().default(false),
  whatsapp: text("whatsapp"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const restaurants = pgTable("restaurants", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").references(() => users.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  cuisine: text("cuisine").notNull(),
  area: text("area").notNull(),
  address: text("address").notNull(),
  lat: doublePrecision("lat"),
  lng: doublePrecision("lng"),
  whatsapp: text("whatsapp").notNull(),
  ownerName: text("owner_name").notNull(),
  photoUrl: text("photo_url"),
  halalAnswer: text("halal_answer", { enum: halalEnum }).notNull().default("none"),
  plan: text("plan", { enum: planEnum }).notNull().default("free"),
  status: text("status", { enum: listingStatusEnum }).notNull().default("pending"),
  malaQuote: text("mala_quote"),
  moods: jsonb("moods").$type<string[]>().notNull().default([]),
  malaScore: numeric("mala_score", { precision: 3, scale: 1 }),
  reviewNote: text("review_note"),
  vettingVisitsRequired: integer("vetting_visits_required").notNull().default(3),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const dishes = pgTable("dishes", {
  id: uuid("id").primaryKey().defaultRandom(),
  restaurantId: uuid("restaurant_id")
    .notNull()
    .references(() => restaurants.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  photoUrl: text("photo_url"),
  vibe: text("vibe", { enum: vibeEnum }),
  mustOrder: boolean("must_order").notNull().default(false),
  vetterRecommendCount: integer("vetter_recommend_count").notNull().default(0),
  travellerRecommendCount: integer("traveller_recommend_count").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const vettingReports = pgTable("vetting_reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  restaurantId: uuid("restaurant_id")
    .notNull()
    .references(() => restaurants.id, { onDelete: "cascade" }),
  vetterCode: text("vetter_code").notNull(),
  foodScore: integer("food_score").notNull(),
  cleanlinessScore: integer("cleanliness_score").notNull(),
  valueScore: integer("value_score").notNull(),
  wouldSendStranger: boolean("would_send_stranger").notNull(),
  claimsHalal: boolean("claims_halal").notNull().default(false),
  staffCanExplain: boolean("staff_can_explain").notNull().default(false),
  halalNotes: text("halal_notes"),
  privateNote: text("private_note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const ratings = pgTable(
  "ratings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    restaurantId: uuid("restaurant_id")
      .notNull()
      .references(() => restaurants.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    rating: integer("rating").notNull(),
    note: text("note"),
    dishId: uuid("dish_id").references(() => dishes.id, { onDelete: "set null" }),
    dishName: text("dish_name"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("ratings_restaurant_user_idx").on(t.restaurantId, t.userId)],
);

export const listingReports = pgTable("listing_reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  restaurantId: uuid("restaurant_id")
    .notNull()
    .references(() => restaurants.id, { onDelete: "cascade" }),
  restaurantName: text("restaurant_name").notNull(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  reason: text("reason").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
