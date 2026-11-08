import { getApprovedRestaurants } from "@/lib/queries";
import { ExploreClient } from "./explore-client";

export const dynamic = "force-dynamic";

export default async function ExplorePage() {
  const restaurants = await getApprovedRestaurants();

  const data = restaurants.map((r) => ({
    id: r.id,
    name: r.name,
    cuisine: r.cuisine,
    area: r.area,
    address: r.address,
    lat: r.lat,
    lng: r.lng,
    malaQuote: r.malaQuote,
    moods: r.moods,
    halal: r.halalAnswer,
    photoUrl: r.photoUrl,
  }));

  return <ExploreClient restaurants={data} />;
}
