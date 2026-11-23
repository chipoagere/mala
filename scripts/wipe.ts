// Destructive: deletes every row in every table. Run only against a database
// you intend to fully reset (e.g. clearing seed/test data before a release).
// Uses DATABASE_URL directly (the table-owning role) so it works regardless
// of RLS — see scripts/seed.ts for why.
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "../src/db/schema";
import { posts, follows, restaurants, users } from "../src/db/schema";

const db = drizzle(neon(process.env.DATABASE_URL!), { schema });

async function main() {
  await db.delete(posts);
  await db.delete(follows);
  await db.delete(restaurants);
  await db.delete(users);

  console.log("Wiped all rows from posts, follows, restaurants, users.");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
