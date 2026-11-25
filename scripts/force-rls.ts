// One-off: FORCE row level security on every RLS-enabled table. Needed
// because the app connects as the tables' owning role (neondb_owner), and
// Postgres exempts owners from RLS by default unless FORCE is set.
import { getDb } from "../src/db";
import { sql } from "drizzle-orm";

const TABLES = [
  "users", "posts", "follows", "likes", "comments", "saves",
  "post_tags", "notifications", "blocks", "reports", "place_suggestions",
  "minutes", "minute_likes",
];

async function main() {
  const db = getDb();
  for (const table of TABLES) {
    await db.execute(sql.raw(`alter table "${table}" force row level security`));
    console.log(`forced RLS on ${table}`);
  }
}
main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
