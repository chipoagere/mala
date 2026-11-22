import Link from "next/link";
import type { users as usersTable } from "@/db/schema";
import { MalaMascot } from "@/components/mascot";
import { RatingFace } from "@/components/mala-rating-faces";
import { RestaurantMap } from "@/components/map";
import { DEFAULT_CENTER } from "@/lib/geo";
import { ProfileEditForm } from "@/components/profile-edit-form";
import { FollowButton } from "@/components/follow-button";
import { Button } from "@/components/ui/button";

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
      <div className="px-4 py-6 flex flex-col items-center text-center">
        {user.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.image} alt={user.name} className="w-20 h-20 rounded-full object-cover" />
        ) : (
          <MalaMascot expression="happy" size={80} />
        )}
        <h1 className="font-extrabold text-lg mt-3">{user.name}</h1>
        <p className="text-xs text-muted">@{user.username}</p>
        {user.bio && <p className="text-sm mt-2 max-w-sm">{user.bio}</p>}

        <div className="flex items-center gap-4 mt-3 text-sm">
          <span>
            <strong>{posts.length}</strong> <span className="text-muted">posts</span>
          </span>
          <span>
            <strong>{followCounts.followers}</strong> <span className="text-muted">followers</span>
          </span>
          <span>
            <strong>{followCounts.following}</strong> <span className="text-muted">following</span>
          </span>
        </div>

        {streak.currentWeeks > 0 && (
          <div className="pill bg-spice/10 text-spice text-xs font-bold px-4 py-1.5 mt-3 flex items-center gap-1.5">
            🔥 {streak.currentWeeks}-week streak
            {streak.atRisk && <span className="text-dark/60">· post soon!</span>}
          </div>
        )}

        <div className="mt-4 flex gap-2">
          {isSelf ? (
            <>
              <ProfileEditForm name={user.name} bio={user.bio} />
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

      <div className="px-4 py-4">
        <h2 className="font-extrabold text-sm text-muted uppercase tracking-wide mb-3">Posts</h2>
        {posts.length === 0 ? (
          <p className="text-sm text-muted">No posts yet — find a restaurant on the map and post.</p>
        ) : (
          <div className="grid grid-cols-3 gap-1.5">
            {posts.map((post) => (
              <Link
                key={post.id}
                href={`/restaurant/${post.restaurant.placeId}`}
                className="relative aspect-square rounded-xl overflow-hidden bg-dark/5"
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
