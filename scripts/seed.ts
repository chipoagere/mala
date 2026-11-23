// Seeds two clearly fictional demo accounts for testing. Uses DATABASE_URL
// directly (the table-owning role) rather than the shared getDb() helper —
// that resolves to the restricted, RLS-enforced APP_DATABASE_URL role once
// it's set (see scripts/create-app-role.ts), which would reject inserting
// posts/follows for someone else's user id. A seed script is inherently an
// admin operation, so it's expected to bypass RLS like this.
import bcrypt from "bcryptjs";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "../src/db/schema";
import { users, restaurants, posts, follows } from "../src/db/schema";

const db = drizzle(neon(process.env.DATABASE_URL!), { schema });

async function main() {
  const passwordHash = await bcrypt.hash("password123", 10);
  const [alice, bob] = await db
    .insert(users)
    .values([
      {
        name: "Alice Demo",
        username: "alice-demo",
        email: "alice-demo@example.com",
        passwordHash,
        bio: "Fictional demo account — dumplings or bust.",
        ageConfirmed: true,
        onboardingCompletedAt: new Date(),
      },
      {
        name: "Bob Demo",
        username: "bob-demo",
        email: "bob-demo@example.com",
        passwordHash,
        bio: "Fictional demo account — always hungry in Harare.",
        ageConfirmed: true,
        onboardingCompletedAt: new Date(),
      },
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
    .onConflictDoUpdate({
      target: restaurants.placeId,
      set: { name: "Avondale Dumpling House" },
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
  console.log(`Demo login: alice-demo@example.com / bob-demo@example.com, password "password123".`);
  console.log(`Remove before launch with: npm run db:wipe-demo`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
