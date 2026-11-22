// Destructive: deletes every row in every table. Run only against a database
// you intend to fully reset (e.g. clearing seed/test data before a release).
import { getDb } from "../src/db";
import { posts, follows, restaurants, accounts, users } from "../src/db/schema";

async function main() {
  const db = getDb();

  await db.delete(posts);
  await db.delete(follows);
  await db.delete(restaurants);
  await db.delete(accounts);
  await db.delete(users);

  console.log("Wiped all rows from posts, follows, restaurants, accounts, users.");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
