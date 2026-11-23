import { notFound } from "next/navigation";
import { getOrCreateRestaurant } from "@/lib/queries";
import { restaurantFallbackFromSearchParams } from "@/lib/places";
import { PostForm } from "./post-form";

export default async function PostPage({
  params,
  searchParams,
}: {
  params: Promise<{ placeId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { placeId } = await params;
  const restaurant = await getOrCreateRestaurant(placeId, restaurantFallbackFromSearchParams(await searchParams));
  if (!restaurant) notFound();

  return (
    <main className="flex-1 flex flex-col px-4 py-4">
      <h1 className="font-semibold text-lg">Post at {restaurant.name}</h1>
      <p className="text-sm text-muted mb-4">{restaurant.address}</p>
      <PostForm placeId={placeId} />
    </main>
  );
}
