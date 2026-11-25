import { notFound } from "next/navigation";
import {
  getOrCreateRestaurant,
  getPostsForRestaurant,
  getMergedRestaurantIds,
  getAverageRating,
  getFriendsWhoVisited,
  getEngagementForPosts,
  getTagsForPosts,
  isRestaurantSaved,
} from "@/lib/queries";
import { LinkButton } from "@/components/ui/button";
import { PostCard } from "@/components/post-card";
import { auth } from "@/lib/auth";
import { restaurantFallbackFromSearchParams } from "@/lib/places";
import { placeLabelText, dietTagLabels } from "@/lib/place-labels";
import { SuggestPlaceForm } from "@/components/suggest-place-form";
import { SaveRestaurantButton } from "@/components/save-restaurant-button";
import { UserAvatar } from "@/components/user-row";
import { ShareButton } from "@/components/share-button";
import Link from "next/link";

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

  const session = await auth();
  const viewerId = session?.user?.id;

  const [postsForRestaurant, mergedIds] = await Promise.all([
    getPostsForRestaurant(restaurant.id, viewerId),
    getMergedRestaurantIds(restaurant.id),
  ]);

  const postIds = postsForRestaurant.map((p) => p.id);
  const [avgRating, friends, engagementMap, tagsMap, saved] = await Promise.all([
    getAverageRating(mergedIds),
    viewerId ? getFriendsWhoVisited(mergedIds, viewerId) : Promise.resolve([]),
    getEngagementForPosts(postIds, viewerId),
    getTagsForPosts(postIds),
    viewerId ? isRestaurantSaved(viewerId, restaurant.id) : Promise.resolve(false),
  ]);

  const photos = [
    ...(restaurant.photoUrl ? [restaurant.photoUrl] : []),
    ...postsForRestaurant.flatMap((p) => p.photos),
  ].slice(0, 9);

  return (
    <main className="flex-1 flex flex-col">
      <div className="h-48 bg-dark/5 overflow-x-auto flex gap-1 snap-x">
        {photos.length > 0 ? (
          photos.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} src={src} alt={restaurant.name} className="h-full w-full object-cover snap-start shrink-0" />
          ))
        ) : (
          <div className="w-full flex items-center justify-center text-4xl text-dark/20">🍽</div>
        )}
      </div>

      <div className="px-4 py-4">
        <div className="flex items-start justify-between gap-2">
          <h1 className="font-semibold text-xl">{restaurant.name}</h1>
          <ShareButton title={restaurant.name} text={`Check out ${restaurant.name} on Mala`} path={`/restaurant/${placeId}`} />
        </div>
        <p className="text-sm text-muted">{restaurant.address}</p>

        <div className="flex items-center gap-2 mt-2 flex-wrap">
          {placeLabelText(restaurant.primaryType) && (
            <span className="pill inline-block bg-cream text-xs font-semibold px-3 py-1">
              {placeLabelText(restaurant.primaryType)}
            </span>
          )}
          {avgRating && (
            <span className="pill inline-flex items-center gap-1 bg-cream text-xs font-semibold px-3 py-1">
              {avgRating.average.toFixed(1)} / 5 · {avgRating.count} {avgRating.count === 1 ? "rating" : "ratings"}
            </span>
          )}
        </div>

        {dietTagLabels(restaurant.dietTags).length > 0 && (
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            {dietTagLabels(restaurant.dietTags).map((label) => (
              <span
                key={label}
                className="pill inline-block text-xs font-semibold px-3 py-1"
                style={{ background: "#fdf3e7", color: "#c6342a" }}
              >
                {label}
              </span>
            ))}
          </div>
        )}
        {dietTagLabels(restaurant.dietTags).length > 0 && (
          <p className="text-[11px] text-muted mt-1">As tagged on OpenStreetMap — always worth confirming with the restaurant.</p>
        )}

        {friends.length > 0 && (
          <div className="flex items-center gap-2 mt-3">
            <div className="flex -space-x-2">
              {friends.map((f) => (
                <Link key={f.id} href={`/u/${f.username}`} title={f.name}>
                  <UserAvatar user={f} size={28} />
                </Link>
              ))}
            </div>
            <p className="text-xs text-muted">{friends.length === 1 ? `${friends[0].name} has` : "Friends have"} been here</p>
          </div>
        )}

        <div className="flex gap-2 mt-4">
          <LinkButton href={`/restaurant/${placeId}/post`} className="flex-1">
            Post here
          </LinkButton>
          {viewerId && <SaveRestaurantButton restaurantId={restaurant.id} placeId={placeId} initialSaved={saved} />}
        </div>

        <div className="mt-3">
          <SuggestPlaceForm mode="correction" restaurantId={restaurant.id} currentName={restaurant.name} />
        </div>
      </div>

      {photos.length > 0 && (
        <div className="grid grid-cols-3 gap-[2px] border-y border-dark/10">
          {photos.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} src={src} alt="" className="aspect-square object-cover w-full" />
          ))}
        </div>
      )}

      <div className="px-4 py-4 flex flex-col gap-3">
        <h2 className="font-semibold text-sm text-muted uppercase tracking-wide">
          {postsForRestaurant.length} {postsForRestaurant.length === 1 ? "post" : "posts"}
        </h2>
        {postsForRestaurant.length === 0 ? (
          <p className="text-sm text-muted">No one&apos;s posted here yet — be the first.</p>
        ) : (
          postsForRestaurant.map((post) => (
            <PostCard
              key={post.id}
              post={{ ...post, restaurant: { id: restaurant.id, name: restaurant.name, placeId }, tags: tagsMap.get(post.id) }}
              viewerId={viewerId}
              engagement={engagementMap.get(post.id)}
              savedInitial={saved}
            />
          ))
        )}
      </div>
    </main>
  );
}
