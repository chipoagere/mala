// Reverses scripts/seed-demo.ts: deletes every account it marked
// is_demo = true. Posts, minutes, comments, likes, and follows (both
// directions — including your own follows of these accounts) are removed
// automatically via the `on delete cascade` foreign keys in src/db/schema.ts;
// this script's own job is deleting their uploaded Blob files first (DB
// cascade doesn't touch storage) and then the user rows.
//
// Safe by default: running `npm run seed:demo:remove` with no flags only
// prints what it would delete. Pass --yes to actually execute it.
//
// The pre-existing "Test Chipo" test account is NOT touched unless you also
// pass --remove-test-chipo — that's a separate, explicit opt-in since it
// predates this seed and isn't marked is_demo.
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { del } from "@vercel/blob";
import { eq, inArray } from "drizzle-orm";
import * as schema from "../src/db/schema";
import { users, posts, minutes } from "../src/db/schema";

const EXECUTE = process.argv.includes("--yes");
const REMOVE_TEST_CHIPO = process.argv.includes("--remove-test-chipo");

const db = drizzle(neon(process.env.DATABASE_URL!), { schema });

async function collectBlobUrls(userIds: string[]) {
  if (userIds.length === 0) return [] as string[];
  const [postRows, minuteRows] = await Promise.all([
    db.query.posts.findMany({ where: inArray(posts.userId, userIds), columns: { photos: true } }),
    db.query.minutes.findMany({ where: inArray(minutes.userId, userIds), columns: { videoUrl: true, thumbnailUrl: true } }),
  ]);
  const urls: string[] = [];
  for (const p of postRows) urls.push(...(p.photos as string[]));
  for (const m of minuteRows) {
    urls.push(m.videoUrl);
    if (m.thumbnailUrl) urls.push(m.thumbnailUrl);
  }
  return urls.filter((u) => u.startsWith("http"));
}

async function main() {
  const dbUrl = new URL(process.env.DATABASE_URL!);
  console.log(`Target database: ${dbUrl.hostname}${dbUrl.pathname}`);
  console.log(EXECUTE ? "Mode: EXECUTING (--yes passed)\n" : "Mode: DRY RUN (pass --yes to actually delete anything)\n");

  const demoUsers = await db.query.users.findMany({ where: eq(users.isDemo, true) });
  const demoIds = demoUsers.map((u) => u.id);
  const demoBlobUrls = await collectBlobUrls(demoIds);

  console.log(`Demo accounts (is_demo = true): ${demoUsers.length}`);
  for (const u of demoUsers) console.log(`  @${u.username} (${u.name})`);
  console.log(`Their uploaded files to delete from Blob storage: ${demoBlobUrls.length}`);
  console.log("Deleting these accounts also removes (via cascade): their posts, Mala Minutes, comments, likes, and all follow edges — including your own follow of each one.\n");

  let testChipo: typeof users.$inferSelect | undefined;
  let testChipoBlobUrls: string[] = [];
  if (REMOVE_TEST_CHIPO) {
    testChipo = await db.query.users.findFirst({ where: eq(users.username, "test-chipo") });
    if (testChipo) {
      testChipoBlobUrls = await collectBlobUrls([testChipo.id]);
      console.log(`Also removing pre-existing test account @test-chipo (not a seed-demo account) and its ${testChipoBlobUrls.length} uploaded file(s), as explicitly requested with --remove-test-chipo.\n`);
    } else {
      console.log("--remove-test-chipo was passed, but no @test-chipo account was found — nothing to do there.\n");
    }
  } else {
    console.log('The "Test Chipo" account (@test-chipo) is left untouched. Re-run with --remove-test-chipo to also delete it (after you confirm).\n');
  }

  if (!EXECUTE) {
    console.log("Dry run only — nothing was deleted. Re-run with --yes to execute this plan.");
    return;
  }

  if (demoBlobUrls.length > 0) await del(demoBlobUrls);
  if (demoIds.length > 0) {
    await db.delete(users).where(inArray(users.id, demoIds));
  }
  console.log(`Deleted ${demoIds.length} demo account(s) and ${demoBlobUrls.length} uploaded file(s).`);

  if (testChipo) {
    if (testChipoBlobUrls.length > 0) await del(testChipoBlobUrls);
    await db.delete(users).where(eq(users.id, testChipo.id));
    console.log(`Deleted @test-chipo and ${testChipoBlobUrls.length} uploaded file(s).`);
  }

  console.log("\nDone.");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
