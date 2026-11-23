import Link from "next/link";
import type { users as usersTable } from "@/db/schema";
import { RatingFace } from "@/components/mala-rating-faces";
import { RestaurantMap } from "@/components/map";
import { DEFAULT_CENTER } from "@/lib/geo";
import { ProfileEditForm } from "@/components/profile-edit-form";
import { FollowButton } from "@/components/follow-button";
import { Button } from "@/components/ui/button";
import { AppHeader } from "@/components/nav/app-header";

type User = typeof usersTable.$inferSelect;

type PostWithRestaurant = {
  id: string;
  rating: number;
  photos: string[];
  dishName: string | null;
  restaurant: { placeId: string; name: string };
};

export function ProfileView({
  user,
  posts,
  followCounts,
  places,
  streak,
  isSelf,
  isFollowing,
  onSignOut,
}: {
  user: User;
  posts: PostWithRestaurant[];
  followCounts: { followers: number; following: number };
  places: { id: string; placeId: string; name: string; lat: number; lng: number }[];
  streak: { currentWeeks: number; atRisk: boolean };
  isSelf: boolean;
  isFollowing?: boolean;
  onSignOut?: () => Promise<void>;
}) {
  const center = places[0] ? { lat: places[0].lat, lng: places[0].lng } : DEFAULT_CENTER;

  return (
    <main className="flex-1 flex flex-col">
      <AppHeader title={`@${user.username}`} />

      <div className="px-4 py-5">
        <div className="flex items-center gap-5">
          {user.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.image} alt={user.name} className="w-20 h-20 rounded-full object-cover shrink-0" />
          ) : (
            <div className="w-20 h-20 rounded-full shrink-0 bg-cream flex items-center justify-center text-2xl font-semibold text-muted">
              {user.name.charAt(0).toUpperCase()}
            </div>
          )}

          <div className="flex items-center gap-5 text-sm flex-1">
            <span className="flex flex-col items-center">
              <strong className="text-base">{posts.length}</strong>
              <span className="text-muted text-xs">posts</span>
            </span>
            <span className="flex flex-col items-center">
              <strong className="text-base">{followCounts.followers}</strong>
              <span className="text-muted text-xs">followers</span>
            </span>
            <span className="flex flex-col items-center">
              <strong className="text-base">{followCounts.following}</strong>
              <span className="text-muted text-xs">following</span>
            </span>
          </div>
        </div>

        <h1 className="font-semibold text-sm mt-3">{user.name}</h1>
        {user.bio && <p className="text-sm text-muted mt-0.5">{user.bio}</p>}

        {streak.currentWeeks > 0 && (
          <div className="pill bg-cream text-dark text-xs font-semibold px-3 py-1.5 mt-3 inline-flex items-center gap-1.5">
            🔥 {streak.currentWeeks}-week streak
            {streak.atRisk && <span className="text-muted">· post soon!</span>}
          </div>
        )}

        <div className="mt-3 flex gap-2">
          {isSelf ? (
            <>
              <ProfileEditForm name={user.name} username={user.username} bio={user.bio} image={user.image} />
              {onSignOut && (
                <form action={onSignOut}>
                  <Button type="submit" variant="secondary">
                    Sign out
                  </Button>
                </form>
              )}
            </>
          ) : (
            <FollowButton targetUserId={user.id} targetUsername={user.username} initialFollowing={!!isFollowing} />
          )}
        </div>
      </div>

      {places.length > 0 && (
        <div className="h-40 px-4">
          <RestaurantMap
            center={[center.lat, center.lng]}
            markers={places.map((p) => ({ id: p.placeId, name: p.name, lat: p.lat, lng: p.lng }))}
          />
        </div>
      )}

      <div className="border-t border-dark/10 pt-3">
        {posts.length === 0 ? (
          <p className="text-sm text-muted px-4 pb-4">No posts yet — find a restaurant on the map and post.</p>
        ) : (
          <div className="grid grid-cols-3 gap-[2px]">
            {posts.map((post) => (
              <Link
                key={post.id}
                href={`/restaurant/${post.restaurant.placeId}`}
                className="relative aspect-square overflow-hidden bg-dark/5"
              >
                {post.photos[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={post.photos[0]} alt={post.dishName ?? post.restaurant.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-2xl">🍽️</div>
                )}
                <span className="absolute bottom-1 right-1 bg-white/90 rounded-full p-0.5">
                  <RatingFace rating={post.rating} size={18} />
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
