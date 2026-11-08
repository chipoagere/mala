import { getDb } from "../src/db";
import { restaurants, dishes, vettingReports } from "../src/db/schema";

async function main() {
  const db = getDb();

  const [r] = await db
    .insert(restaurants)
    .values({
      name: "Avondale Dumpling House",
      cuisine: "Pan-Asian",
      area: "Avondale",
      address: "12 King George Rd, Avondale, Harare",
      lat: -17.8012,
      lng: 31.0365,
      whatsapp: "+263771234567",
      ownerName: "Tanya M.",
      halalAnswer: "friendly",
      plan: "featured",
      status: "approved",
      malaQuote: "Order the chilli oil dumplings or don't bother coming, honestly.",
      moods: ["comfort", "spicy", "sharing"],
      malaScore: "4.6",
    })
    .returning();

  await db.insert(dishes).values([
    {
      restaurantId: r.id,
      name: "Chilli oil dumplings",
      description: "Hand-folded pork dumplings swimming in house chilli oil.",
      vibe: "spicy",
      mustOrder: true,
      vetterRecommendCount: 4,
      travellerRecommendCount: 11,
    },
    {
      restaurantId: r.id,
      name: "Sharing hotpot",
      description: "Good for 3-4 people, mild or spicy broth.",
      vibe: "sharing",
      mustOrder: false,
      vetterRecommendCount: 2,
      travellerRecommendCount: 5,
    },
  ]);

  await db.insert(vettingReports).values([
    {
      restaurantId: r.id,
      vetterCode: "V-014",
      foodScore: 5,
      cleanlinessScore: 5,
      valueScore: 4,
      wouldSendStranger: true,
      claimsHalal: true,
      staffCanExplain: true,
      halalNotes: "No pork used in halal-marked dishes, separate fryer.",
      privateNote: "Kitchen was spotless, owner very transparent.",
    },
    {
      restaurantId: r.id,
      vetterCode: "V-009",
      foodScore: 4,
      cleanlinessScore: 5,
      valueScore: 5,
      wouldSendStranger: true,
      claimsHalal: true,
      staffCanExplain: true,
    },
    {
      restaurantId: r.id,
      vetterCode: "V-022",
      foodScore: 5,
      cleanlinessScore: 4,
      valueScore: 4,
      wouldSendStranger: true,
      claimsHalal: true,
      staffCanExplain: false,
      halalNotes: "Front staff couldn't explain sourcing in detail, but kitchen lead could.",
    },
  ]);

  console.log(`Seeded ${r.name} (${r.id})`);
}

main().then(() => process.exit(0)).catch((err) => {
  console.error(err);
  process.exit(1);
});
