// Exercises RLS end-to-end using the restricted `mala_app` role (created by
// create-app-role.ts) — plain (public) reads still work, a user can write
// their own rows, and a user CANNOT write/alter another user's rows.
//
// Uses APP_DATABASE_URL (the mala_app role's connection string) rather than
// DATABASE_URL, since DATABASE_URL still points at neondb_owner today, which
// has BYPASSRLS and would make every check in this script trivially pass
// without actually proving anything. Run:
//   APP_DATABASE_URL="<url from create-app-role.ts>" npx dotenv -e .env.local -- tsx scripts/test-rls.ts
import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import ws from "ws";
import * as schema from "../src/db/schema";
import { users, posts, restaurants, saves, follows } from "../src/db/schema";
import { eq, and, sql } from "drizzle-orm";

const APP_DATABASE_URL = process.env.APP_DATABASE_URL;
if (!APP_DATABASE_URL) {
  console.error("Set APP_DATABASE_URL to the mala_app connection string printed by create-app-role.ts");
  process.exit(1);
}

neonConfig.webSocketConstructor = ws;
const pool = new Pool({ connectionString: APP_DATABASE_URL });
const db = drizzle(pool, { schema });

async function withUserContext<T>(userId: string, fn: (tx: typeof db) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.user_id', ${userId}, true)`);
    return fn(tx as unknown as typeof db);
  });
}

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(`FAIL: ${msg}`);
  console.log(`ok: ${msg}`);
}

async function main() {
  // --- setup: two throwaway users + a restaurant (plain client, no context — proves signup-style inserts still work) ---
  const [userA, userB] = await db
    .insert(users)
    .values([
      { name: "RLS Test A", username: `rls-test-a-${Date.now()}`, email: `rls-test-a-${Date.now()}@example.com`, passwordHash: "x" },
      { name: "RLS Test B", username: `rls-test-b-${Date.now()}`, email: `rls-test-b-${Date.now()}@example.com`, passwordHash: "x" },
    ])
    .returning();
  assert(userA && userB, "created two test users via plain client (permissive insert policy)");

  const [restaurant] = await db
    .insert(restaurants)
    .values({ placeId: `rls-test-${Date.now()}`, name: "RLS Test Diner", address: "1 Test St", lat: 0, lng: 0 })
    .returning();

  try {
    const publicUser = await db.query.users.findFirst({ where: eq(users.id, userA.id) });
    assert(publicUser?.id === userA.id, "plain client can still SELECT users (permissive select policy)");

    const [postA] = await withUserContext(userA.id, (tx) =>
      tx.insert(posts).values({ restaurantId: restaurant.id, userId: userA.id, rating: 5, photos: [] }).returning(),
    );
    assert(postA?.userId === userA.id, "user A can insert their own post via withUserContext");

    const updateResult = await withUserContext(userB.id, (tx) =>
      tx.update(posts).set({ caption: "hacked" }).where(eq(posts.id, postA.id)).returning(),
    );
    assert(updateResult.length === 0, "user B's update of A's post affects 0 rows (RLS blocked it)");

    const deleteResult = await withUserContext(userB.id, (tx) => tx.delete(posts).where(eq(posts.id, postA.id)).returning());
    assert(deleteResult.length === 0, "user B's delete of A's post affects 0 rows (RLS blocked it)");

    const stillThere = await db.query.posts.findFirst({ where: eq(posts.id, postA.id) });
    assert(!!stillThere, "A's post survived B's attempted update/delete");

    await withUserContext(userA.id, (tx) => tx.insert(saves).values({ userId: userA.id, restaurantId: restaurant.id }));
    const aSeesOwnSave = await withUserContext(userA.id, (tx) =>
      tx.query.saves.findFirst({ where: and(eq(saves.userId, userA.id), eq(saves.restaurantId, restaurant.id)) }),
    );
    assert(!!aSeesOwnSave, "A can read their own save");
    const bCannotForgeASave = await withUserContext(userB.id, (tx) =>
      tx.insert(saves).values({ userId: userA.id, restaurantId: restaurant.id }).onConflictDoNothing().returning(),
    ).catch(() => []);
    assert(bCannotForgeASave.length === 0, "B cannot insert a save row claiming to be A");

    await withUserContext(userA.id, (tx) => tx.insert(follows).values({ followerId: userA.id, followingId: userB.id, status: "pending" }));
    const bogusAccept = await withUserContext(userA.id, (tx) =>
      tx
        .update(follows)
        .set({ status: "accepted" })
        .where(and(eq(follows.followerId, userA.id), eq(follows.followingId, userB.id)))
        .returning(),
    );
    assert(bogusAccept.length === 0, "the follower (A) cannot accept their own pending request — only the target (B) can");
    const realAccept = await withUserContext(userB.id, (tx) =>
      tx
        .update(follows)
        .set({ status: "accepted" })
        .where(and(eq(follows.followerId, userA.id), eq(follows.followingId, userB.id)))
        .returning(),
    );
    assert(realAccept.length === 1, "the target (B) can accept the follow request");

    await withUserContext(userA.id, (tx) => tx.delete(posts).where(eq(posts.id, postA.id)));
  } finally {
    await withUserContext(userA.id, (tx) => tx.delete(users).where(eq(users.id, userA.id)));
    await withUserContext(userB.id, (tx) => tx.delete(users).where(eq(users.id, userB.id)));
    await db.delete(restaurants).where(eq(restaurants.id, restaurant.id));
    console.log("cleaned up test rows");
  }

  console.log("\nAll RLS checks passed.");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
