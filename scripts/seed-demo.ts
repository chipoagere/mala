// Creates demo content for recording a Mala walkthrough video: five fake
// accounts, posts and Mala Minutes on real restaurants already in our DB,
// follows/likes/comments between them, and a couple of multi-week streaks.
// Everything is uploaded to our normal Blob storage through the exact same
// compression/EXIF-strip pipeline a real user upload goes through (see
// src/lib/image.ts).
//
// Photos come from Openverse (no API key needed — see lib/openverse.ts).
// Mala Minutes videos need PEXELS_API_KEY (Openverse has no video search);
// without it, Minutes are skipped and reported, everything else still runs.
//
// Fully reversible: every account this creates is marked is_demo = true, and
// `npm run seed:demo:remove` deletes those accounts (cascading to their
// posts/minutes/comments/likes/follows) plus their uploaded media.
//
// Safe by default: running `npm run seed:demo` with no flags only prints the
// plan — it touches neither Pexels/Openverse, Blob, nor the database. Pass
// --yes to actually execute it.
import bcrypt from "bcryptjs";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { put } from "@vercel/blob";
import { ilike, eq, and } from "drizzle-orm";
import * as schema from "../src/db/schema";
import { users, restaurants, posts, minutes, follows, likes, comments } from "../src/db/schema";
import { buildMinuteTags } from "../src/lib/minutes";
import { DEFAULT_CENTER } from "../src/lib/geo";
import { processUploadedImage } from "./lib/image";
import { resolveOpenversePhoto } from "./lib/openverse";
import { resolvePexelsVideo } from "./lib/pexels";
import { findRestaurantByName } from "./lib/foursquare";

const VIDEO_SOURCE_AVAILABLE = !!process.env.PEXELS_API_KEY;

const EXECUTE = process.argv.includes("--yes");
const PASSWORD = "password123";
const YOUR_USERNAME = "__saar.__";

const db = drizzle(neon(process.env.DATABASE_URL!), { schema });

const DEMO_ACCOUNTS = [
  { username: "tari.eats", name: "Tari M.", bio: "Weekend brunch hunter ☕" },
  { username: "kudzi_bites", name: "Kudzi", bio: "Will drive 30 mins for good wings" },
  { username: "nyasha.n", name: "Nyasha", bio: "Trying every dumpling spot in the city" },
  { username: "the.ruvimbo", name: "Ruvimbo", bio: "Sushi, sunsets, repeat" },
  { username: "leo_eatsout", name: "Leo", bio: "Rating every burger I eat 🍔" },
] as const;

type DemoUsername = (typeof DEMO_ACCOUNTS)[number]["username"];

// Spread over the last 5 days, newest last.
const POST_HOURS_AGO = [96, 80, 64, 48, 24, 4];

const DEMO_POSTS: {
  key: number;
  username: DemoUsername;
  restaurantName: string;
  dishName: string;
  rating: number;
  caption: string;
  photoQuery: string;
}[] = [
  {
    key: 1,
    username: "nyasha.n",
    restaurantName: "Avondale Dumpling House",
    dishName: "Pork dumplings, chilli oil",
    rating: 5,
    caption: "The chilli oil alone is worth the trip 🔥",
    photoQuery: "dumplings chilli oil",
  },
  {
    key: 2,
    username: "tari.eats",
    restaurantName: "Mugg & Bean Avondale",
    dishName: "Bottomless coffee, eggs Benedict",
    rating: 4,
    caption: "Sunday reset with the girls",
    photoQuery: "eggs benedict brunch",
  },
  {
    key: 3,
    username: "kudzi_bites",
    restaurantName: "Cafe Nush",
    dishName: "Chicken burger, fries",
    rating: 4,
    caption: "Solid burger, crispy fries, no regrets",
    photoQuery: "chicken burger fries",
  },
  {
    key: 4,
    username: "the.ruvimbo",
    restaurantName: "Istanbul Restaurant",
    dishName: "Mixed grill platter",
    rating: 5,
    caption: "Came hungry, left happy. Share the platter.",
    photoQuery: "mixed grill platter",
  },
  {
    key: 5,
    username: "leo_eatsout",
    restaurantName: "Utano Cafe and Restaurant",
    dishName: "Steak and chips",
    rating: 4,
    caption: "Big portions, good vibes outside",
    photoQuery: "steak and fries restaurant",
  },
  {
    key: 6,
    username: "tari.eats",
    restaurantName: "Vali's Bakery & Café",
    dishName: "Croissant, cappuccino",
    rating: 5,
    caption: "Best croissant I've had in a while 🥐",
    photoQuery: "croissant cappuccino cafe",
  },
];

const MINUTE_HOURS_AGO = [60, 36, 10];

const DEMO_MINUTES: {
  username: DemoUsername;
  restaurantName: string;
  caption: string;
  videoQuery: string;
}[] = [
  {
    username: "nyasha.n",
    restaurantName: "Avondale Dumpling House",
    caption: "POV: you found the best dumplings in Avondale",
    videoQuery: "dumplings steam",
  },
  {
    username: "tari.eats",
    restaurantName: "Mugg & Bean Avondale",
    caption: "Sunday reset ☕",
    videoQuery: "pouring coffee slow motion",
  },
  {
    username: "leo_eatsout",
    restaurantName: "Cafe Nush",
    caption: "Rating this burger honestly…",
    videoQuery: "burger cut in half",
  },
];

// A handful of likes between demo accounts, by post key (see DEMO_POSTS).
const DEMO_LIKES: { username: DemoUsername; postKey: number }[] = [
  { username: "kudzi_bites", postKey: 1 },
  { username: "the.ruvimbo", postKey: 2 },
  { username: "leo_eatsout", postKey: 3 },
  { username: "nyasha.n", postKey: 4 },
  { username: "tari.eats", postKey: 5 },
];

const DEMO_COMMENTS: { username: DemoUsername; postKey: number; body: string }[] = [
  { username: "tari.eats", postKey: 1, body: "Okay I'm going this weekend 👀" },
  { username: "kudzi_bites", postKey: 4, body: "Need to try this asap" },
];

// Users whose post history should show a 2-3 week streak (see
// src/lib/streaks.ts — a streak is "at least one post in each of the last N
// consecutive ISO weeks"). Backfilled as extra posts at the *same*
// restaurant/photo as their main demo post above, 1 and 2 weeks back.
const STREAK_USERNAMES: DemoUsername[] = ["tari.eats", "nyasha.n"];
const STREAK_BACKFILL_DAYS_AGO = [8, 15];

type ResolvedRestaurant = typeof restaurants.$inferSelect;

// Looks for an exact-name match already in our DB. If there isn't one and
// `allowCreate` is set (only true once --yes is passed — a dry run touches
// neither Foursquare nor the database), falls back to a live Foursquare
// lookup near Harare and inserts the result, exactly as the app itself would
// if someone searched for this place on the map and tapped it.
async function resolveRestaurant(name: string, allowCreate: boolean): Promise<ResolvedRestaurant | null> {
  const exact = await db.query.restaurants.findMany({ where: ilike(restaurants.name, name) });
  if (exact.length === 1) return exact[0];
  if (exact.length > 1) {
    console.warn(`  Ambiguous restaurant name "${name}" (${exact.length} exact matches) — skipping.`);
    return null;
  }

  if (!allowCreate) return null;

  const found = await findRestaurantByName(name, DEFAULT_CENTER);
  if (!found) return null;

  const [created] = await db
    .insert(restaurants)
    .values({
      placeId: found.placeId,
      name: found.name,
      address: found.address,
      lat: found.lat,
      lng: found.lng,
      primaryType: found.primaryType,
    })
    .onConflictDoUpdate({ target: restaurants.placeId, set: { name: found.name } })
    .returning();
  console.log(`  Found "${name}" on Foursquare as "${found.name}" — added to our DB.`);
  return created;
}

async function main() {
  const dbUrl = new URL(process.env.DATABASE_URL!);
  console.log(`Target database: ${dbUrl.hostname}${dbUrl.pathname}`);
  console.log(EXECUTE ? "Mode: EXECUTING (--yes passed)\n" : "Mode: DRY RUN (pass --yes to actually create anything)\n");

  // --- Resolve restaurants up front, so we know the real plan before doing
  // anything else (and before spending any Pexels quota). ---
  const restaurantNames = [...new Set([...DEMO_POSTS.map((p) => p.restaurantName), ...DEMO_MINUTES.map((m) => m.restaurantName)])];
  const resolved = new Map<string, ResolvedRestaurant>();
  const missing: string[] = [];
  for (const name of restaurantNames) {
    const r = await resolveRestaurant(name, EXECUTE);
    if (r) resolved.set(name, r);
    else missing.push(name);
  }

  console.log("Restaurant lookup:");
  for (const name of restaurantNames) {
    if (resolved.has(name)) {
      console.log(`  ✓ ${name}`);
    } else if (EXECUTE) {
      console.log(`  ✗ ${name}  (not in our DB and no Foursquare match near Harare — will skip anything attached to it)`);
    } else {
      console.log(`  ? ${name}  (not in our DB yet — will try a live Foursquare lookup when run with --yes)`);
    }
  }
  console.log();

  const postsToCreate = DEMO_POSTS.filter((p) => resolved.has(p.restaurantName));
  const postsSkipped = DEMO_POSTS.filter((p) => !resolved.has(p.restaurantName));
  const minutesToCreate = VIDEO_SOURCE_AVAILABLE ? DEMO_MINUTES.filter((m) => resolved.has(m.restaurantName)) : [];
  const minutesSkippedNoRestaurant = VIDEO_SOURCE_AVAILABLE ? DEMO_MINUTES.filter((m) => !resolved.has(m.restaurantName)) : [];

  console.log(`Plan: ${DEMO_ACCOUNTS.length} demo accounts, ${postsToCreate.length}/${DEMO_POSTS.length} posts, ${minutesToCreate.length}/${DEMO_MINUTES.length} minutes.`);
  if (postsSkipped.length > 0) console.log(`  Posts skipped (restaurant not found): ${postsSkipped.map((p) => `#${p.key} ${p.restaurantName}`).join(", ")}`);
  if (!VIDEO_SOURCE_AVAILABLE) {
    console.log(`  All ${DEMO_MINUTES.length} Mala Minutes skipped: no PEXELS_API_KEY set (Openverse, used for photos, has no video search).`);
  } else if (minutesSkippedNoRestaurant.length > 0) {
    console.log(`  Minutes skipped (restaurant not found): ${minutesSkippedNoRestaurant.map((m) => m.restaurantName).join(", ")}`);
  }
  console.log();

  if (!EXECUTE) {
    console.log("Dry run only — nothing was created. Re-run with --yes to execute this plan.");
    return;
  }

  // --- Accounts ---
  const passwordHash = await bcrypt.hash(PASSWORD, 10);
  const userIdByUsername = new Map<string, string>();
  const createdAccounts: string[] = [];
  const skippedAccounts: string[] = [];

  for (const acc of DEMO_ACCOUNTS) {
    const existing = await db.query.users.findFirst({ where: eq(users.username, acc.username) });
    if (existing) {
      userIdByUsername.set(acc.username, existing.id);
      skippedAccounts.push(acc.username);
      continue;
    }
    const [created] = await db
      .insert(users)
      .values({
        name: acc.name,
        username: acc.username,
        email: `${acc.username.replace(/[^a-z0-9]/g, "")}@mala-demo.example.com`,
        passwordHash,
        bio: acc.bio,
        ageConfirmed: true,
        onboardingCompletedAt: new Date(),
        isDemo: true,
      })
      .returning();
    userIdByUsername.set(acc.username, created.id);
    createdAccounts.push(acc.username);
  }
  console.log(`Accounts: created ${createdAccounts.length} (${createdAccounts.join(", ") || "none"}), already existed ${skippedAccounts.length} (${skippedAccounts.join(", ") || "none"}).`);

  const me = await db.query.users.findFirst({ where: eq(users.username, YOUR_USERNAME) });
  if (!me) console.warn(`  Could not find your account @${YOUR_USERNAME} — skipping the "you follow everyone" step.`);

  // --- Posts ---
  const createdPostIdByKey = new Map<number, string>();
  const postFailures: string[] = [];

  for (let i = 0; i < postsToCreate.length; i++) {
    const p = postsToCreate[i];
    const restaurant = resolved.get(p.restaurantName)!;
    const userId = userIdByUsername.get(p.username)!;

    // Idempotency: re-running the seed shouldn't duplicate a post it already
    // made (e.g. a second run after a restaurant that was missing got added).
    const existingPost = await db.query.posts.findFirst({
      where: and(eq(posts.userId, userId), eq(posts.restaurantId, restaurant.id), eq(posts.dishName, p.dishName)),
    });
    if (existingPost) {
      createdPostIdByKey.set(p.key, existingPost.id);
      console.log(`  Post #${p.key} already exists: @${p.username} → ${p.restaurantName} — skipping.`);
      continue;
    }

    const photo = await resolveOpenversePhoto(p.photoQuery);
    if (!photo) {
      postFailures.push(`#${p.key} (${p.restaurantName}): no Openverse photo found for "${p.photoQuery}"`);
      continue;
    }

    const processed = await processUploadedImage(photo.bytes);
    const blob = await put(`demo/posts/${p.key}-${Date.now()}.jpg`, processed, {
      access: "public",
      addRandomSuffix: true,
      contentType: "image/jpeg",
    });

    const createdAt = new Date(Date.now() - POST_HOURS_AGO[i] * 60 * 60 * 1000);
    const [post] = await db
      .insert(posts)
      .values({
        restaurantId: restaurant.id,
        userId,
        caption: p.caption,
        dishName: p.dishName,
        rating: p.rating,
        photos: [blob.url],
        credit: { photographer: photo.photographer, photographerUrl: photo.photographerUrl, source: "Openverse" },
        createdAt,
        visibleAt: createdAt,
      })
      .returning();
    createdPostIdByKey.set(p.key, post.id);

    // Streak backfill: extra posts at the same spot/photo, 1-2 weeks back.
    if (STREAK_USERNAMES.includes(p.username)) {
      for (const daysAgo of STREAK_BACKFILL_DAYS_AGO) {
        const backfillAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
        await db.insert(posts).values({
          restaurantId: restaurant.id,
          userId,
          caption: p.caption,
          dishName: p.dishName,
          rating: p.rating,
          photos: [blob.url],
          credit: { photographer: photo.photographer, photographerUrl: photo.photographerUrl, source: "Openverse" },
          createdAt: backfillAt,
          visibleAt: backfillAt,
        });
      }
    }

    console.log(`  Post #${p.key} created: @${p.username} → ${p.restaurantName}`);
  }

  // --- Minutes ---
  const minuteFailures: string[] = [];

  for (let i = 0; i < minutesToCreate.length; i++) {
    const m = minutesToCreate[i];
    const restaurant = resolved.get(m.restaurantName)!;
    const userId = userIdByUsername.get(m.username)!;

    const video = await resolvePexelsVideo(m.videoQuery);
    if (!video) {
      minuteFailures.push(`${m.restaurantName} (@${m.username}): no usable Pexels video found for "${m.videoQuery}"`);
      continue;
    }

    const videoBlob = await put(`demo/minutes/${Date.now()}.mp4`, video.videoBytes, {
      access: "public",
      addRandomSuffix: true,
      contentType: "video/mp4",
    });

    let thumbnailUrl: string | null = null;
    if (video.thumbnailBytes) {
      const processedThumb = await processUploadedImage(video.thumbnailBytes);
      const thumbBlob = await put(`demo/minutes/${Date.now()}-thumb.jpg`, processedThumb, {
        access: "public",
        addRandomSuffix: true,
        contentType: "image/jpeg",
      });
      thumbnailUrl = thumbBlob.url;
    }

    const tags = buildMinuteTags({ restaurant, caption: m.caption });
    const createdAt = new Date(Date.now() - MINUTE_HOURS_AGO[i] * 60 * 60 * 1000);

    await db.insert(minutes).values({
      userId,
      restaurantId: restaurant.id,
      videoUrl: videoBlob.url,
      thumbnailUrl,
      caption: m.caption,
      tags,
      credit: { photographer: video.photographer, photographerUrl: video.photographerUrl, source: "Pexels" },
      createdAt,
    });
    console.log(`  Minute created: @${m.username} → ${m.restaurantName}`);
  }

  // --- Social graph: demo accounts all follow each other ---
  const demoIds = DEMO_ACCOUNTS.map((a) => userIdByUsername.get(a.username)!);
  const followRows: { followerId: string; followingId: string }[] = [];
  for (const a of demoIds) {
    for (const b of demoIds) {
      if (a !== b) followRows.push({ followerId: a, followingId: b });
    }
  }
  if (me) {
    for (const b of demoIds) followRows.push({ followerId: me.id, followingId: b });
  }
  if (followRows.length > 0) {
    await db.insert(follows).values(followRows.map((f) => ({ ...f, status: "accepted" as const }))).onConflictDoNothing();
  }
  console.log(`Follows: ${demoIds.length * (demoIds.length - 1)} between demo accounts${me ? ` + ${demoIds.length} from @${YOUR_USERNAME}` : ""}.`);

  // --- Likes ---
  let likesCreated = 0;
  for (const l of DEMO_LIKES) {
    const postId = createdPostIdByKey.get(l.postKey);
    const userId = userIdByUsername.get(l.username);
    if (!postId || !userId) continue;
    await db.insert(likes).values({ postId, userId }).onConflictDoNothing();
    likesCreated++;
  }
  console.log(`Likes: ${likesCreated}/${DEMO_LIKES.length} created (rest skipped — target post wasn't created).`);

  // --- Comments ---
  let commentsCreated = 0;
  const commentFailures: string[] = [];
  for (const c of DEMO_COMMENTS) {
    const postId = createdPostIdByKey.get(c.postKey);
    const userId = userIdByUsername.get(c.username);
    if (!postId || !userId) {
      commentFailures.push(`@${c.username} → post #${c.postKey}: post wasn't created`);
      continue;
    }
    const existingComment = await db.query.comments.findFirst({
      where: and(eq(comments.postId, postId), eq(comments.userId, userId), eq(comments.body, c.body)),
    });
    if (existingComment) continue;
    await db.insert(comments).values({ postId, userId, body: c.body });
    commentsCreated++;
  }
  console.log(`Comments: ${commentsCreated}/${DEMO_COMMENTS.length} created.`);

  console.log("\nDone.");
  console.log(`Demo login for any account: <email above> / "${PASSWORD}" — e.g. tari.eats@mala-demo.example.com`);
  if (postFailures.length > 0) console.log(`\nPost media failures:\n  ${postFailures.join("\n  ")}`);
  if (minuteFailures.length > 0) console.log(`\nMinute media failures:\n  ${minuteFailures.join("\n  ")}`);
  if (commentFailures.length > 0) console.log(`\nComment failures:\n  ${commentFailures.join("\n  ")}`);
  if (missing.length > 0) console.log(`\nRestaurants not found in our DB (skipped): ${missing.join(", ")}`);
  console.log("\nRemove all of this with: npm run seed:demo:remove");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
