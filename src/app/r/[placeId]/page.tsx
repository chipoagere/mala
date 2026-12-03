import { redirect, notFound } from "next/navigation";
import { getRestaurantByPlaceId, recordRestaurantEvent } from "@/lib/restaurant-business";

// Short QR-friendly link printed on a restaurant's table cards — logs a scan
// then sends the diner on to the real restaurant page.
export default async function QrRedirectPage({ params }: { params: Promise<{ placeId: string }> }) {
  const { placeId } = await params;
  const restaurant = await getRestaurantByPlaceId(placeId);
  if (!restaurant) notFound();

  await recordRestaurantEvent(restaurant.id, "qr_scan");
  redirect(`/restaurant/${placeId}`);
}
