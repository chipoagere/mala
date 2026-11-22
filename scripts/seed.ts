import bcrypt from "bcryptjs";
import { getDb } from "../src/db";
import { users, restaurants, posts, follows } from "../src/db/schema";

async function main() {
  const db = getDb();

  const passwordHash = await bcrypt.hash("password123", 10);
  const [alice, bob] = await db
    .insert(users)
    .values([
      { name: "Alice", username: "alice", email: "alice@example.com", passwordHash, bio: "Dumplings or bust." },
      { name: "Bob", username: "bob", email: "bob@example.com", passwordHash, bio: "Always hungry in Harare." },
    ])
    .returning();

  const [restaurant] = await db
    .insert(restaurants)
    .values({
      placeId: "seed-avondale-dumpling-house",
      name: "Avondale Dumpling House",
      address: "12 King George Rd, Avondale, Harare",
      lat: -17.8012,
      lng: 31.0365,
      primaryType: "restaurant",
    })
    .returning();

  await db.insert(posts).values([
    {
      restaurantId: restaurant.id,
      userId: alice.id,
      caption: "Order the chilli oil dumplings or don't bother coming, honestly.",
      dishName: "Chilli oil dumplings",
      rating: 5,
      photos: [],
    },
    {
      restaurantId: restaurant.id,
      userId: bob.id,
      caption: "Good for sharing with a group.",
      dishName: "Sharing hotpot",
      rating: 4,
      photos: [],
    },
  ]);

  await db.insert(follows).values({ followerId: bob.id, followingId: alice.id });

  console.log(`Seeded ${restaurant.name} (${restaurant.id}) with posts from ${alice.name} and ${bob.name}.`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
