import { notFound } from "next/navigation";
import { getOrCreateRestaurant } from "@/lib/queries";
import { PostForm } from "./post-form";

export default async function PostPage({ params }: { params: Promise<{ placeId: string }> }) {
  const { placeId } = await params;
  const restaurant = await getOrCreateRestaurant(placeId);
  if (!restaurant) notFound();

  return (
    <main className="flex-1 flex flex-col px-4 py-4">
      <h1 className="font-extrabold text-lg">Post at {restaurant.name}</h1>
      <p className="text-sm text-muted mb-4">{restaurant.address}</p>
      <PostForm placeId={placeId} />
    </main>
  );
}
