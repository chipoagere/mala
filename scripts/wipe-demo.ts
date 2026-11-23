// Removes just the fictional demo accounts seed.ts creates (and their
// posts/follows via cascade) — run this before launch instead of the
// full `db:wipe`, which deletes everything.
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "../src/db/schema";
import { users } from "../src/db/schema";
import { inArray } from "drizzle-orm";

const db = drizzle(neon(process.env.DATABASE_URL!), { schema });

async function main() {
  const deleted = await db
    .delete(users)
    .where(inArray(users.username, ["alice-demo", "bob-demo"]))
    .returning({ username: users.username });

  console.log(deleted.length > 0 ? `Removed demo accounts: ${deleted.map((u) => u.username).join(", ")}` : "No demo accounts found.");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
