import { notFound } from "next/navigation";
import { getOrCreateRestaurant, getPostsForRestaurant } from "@/lib/queries";
import { LinkButton } from "@/components/ui/button";
import { PostCard } from "@/components/post-card";
import { auth } from "@/lib/auth";
import { restaurantFallbackFromSearchParams } from "@/lib/places";
import { placeLabelText } from "@/lib/place-labels";
import { SuggestPlaceForm } from "@/components/suggest-place-form";

export default async function RestaurantPage({
  params,
  searchParams,
}: {
  params: Promise<{ placeId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { placeId } = await params;
  const restaurant = await getOrCreateRestaurant(placeId, restaurantFallbackFromSearchParams(await searchParams));
  if (!restaurant) notFound();

  const [session, postsForRestaurant] = await Promise.all([auth(), getPostsForRestaurant(restaurant.id)]);

  const photos = [
    ...(restaurant.photoUrl ? [restaurant.photoUrl] : []),
    ...postsForRestaurant.flatMap((p) => p.photos).slice(0, 8),
  ];

  return (
    <main className="flex-1 flex flex-col">
      <div className="h-48 bg-dark/5 overflow-x-auto flex gap-1 snap-x">
        {photos.length > 0 ? (
          photos.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} src={src} alt={restaurant.name} className="h-full w-full object-cover snap-start shrink-0" />
          ))
        ) : (
          <div className="w-full flex items-center justify-center text-4xl">🍽️</div>
        )}
      </div>

      <div className="px-4 py-4">
        <h1 className="font-semibold text-xl">{restaurant.name}</h1>
        <p className="text-sm text-muted">{restaurant.address}</p>
        {placeLabelText(restaurant.primaryType) && (
          <span className="pill inline-block bg-cream text-xs font-semibold px-3 py-1 mt-2">
            {placeLabelText(restaurant.primaryType)}
          </span>
        )}

        <LinkButton href={`/restaurant/${placeId}/post`} className="w-full mt-4">
          Post here
        </LinkButton>

        <div className="mt-3">
          <SuggestPlaceForm mode="correction" restaurantId={restaurant.id} currentName={restaurant.name} />
        </div>
      </div>

      <div className="px-4 pb-6 flex flex-col gap-3">
        <h2 className="font-semibold text-sm text-muted uppercase tracking-wide">
          {postsForRestaurant.length} {postsForRestaurant.length === 1 ? "post" : "posts"}
        </h2>
        {postsForRestaurant.length === 0 ? (
          <p className="text-sm text-muted">No one&apos;s posted here yet — be the first.</p>
        ) : (
          postsForRestaurant.map((post) => (
            <PostCard key={post.id} post={post} viewerId={session?.user?.id} />
          ))
        )}
      </div>
    </main>
  );
}
