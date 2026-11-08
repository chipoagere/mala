// Destructive: deletes every row in every table. Run only against a database
// you intend to fully reset (e.g. clearing seed/test data before a release).
import { getDb } from "../src/db";
import { ratings, listingReports, vettingReports, dishes, restaurants, users } from "../src/db/schema";

async function main() {
  const db = getDb();

  await db.delete(ratings);
  await db.delete(listingReports);
  await db.delete(vettingReports);
  await db.delete(dishes);
  await db.delete(restaurants);
  await db.delete(users);

  console.log("Wiped all rows from ratings, listing_reports, vetting_reports, dishes, restaurants, users.");
}

main().then(() => process.exit(0)).catch((err) => {
  console.error(err);
  process.exit(1);
});
