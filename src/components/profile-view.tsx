import Link from "next/link";
import type { users as usersTable } from "@/db/schema";
import { RatingFace } from "@/components/mala-rating-faces";
import { RestaurantMap } from "@/components/map";
import { DEFAULT_CENTER } from "@/lib/geo";
import { ProfileEditForm } from "@/components/profile-edit-form";
import { FollowButton } from "@/components/follow-button";
import { MessageButton } from "@/components/message-button";
import { Button, LinkButton } from "@/components/ui/button";
import { AppHeader } from "@/components/nav/app-header";
import { UserAvatar, VerifiedFounderBadge } from "@/components/user-row";
import { BlockButton } from "@/components/block-button";
import { ReportButton } from "@/components/report-button";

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
  postCount,
  followCounts,
  places,
  streak,
  isSelf,
  isFollowing,
  isPending,
  locked,
  savedPlaces,
  onSignOut,
}: {
  user: User;
  posts: PostWithRestaurant[];
  postCount?: number;
  followCounts: { followers: number; following: number };
  places: { id: string; placeId: string; name: string; lat: number; lng: number }[];
  streak: { currentWeeks: number; atRisk: boolean };
  isSelf: boolean;
  isFollowing?: boolean;
  isPending?: boolean;
  locked?: boolean;
  savedPlaces?: { placeId: string; name: string }[];
  onSignOut?: () => Promise<void>;
}) {
  const center = places[0] ? { lat: places[0].lat, lng: places[0].lng } : DEFAULT_CENTER;

  return (
    <main className="flex-1 flex flex-col">
      <AppHeader title={`@${user.username}`} />

      <div className="px-4 py-5">
        <div className="flex items-center gap-5">
          <UserAvatar user={user} size={80} />

          <div className="flex items-center gap-5 text-sm flex-1">
            <span className="flex flex-col items-center">
              <strong className="text-base">{postCount ?? posts.length}</strong>
              <span className="text-muted text-xs">posts</span>
            </span>
            <Link href={`/u/${user.username}/followers`} className="flex flex-col items-center">
              <strong className="text-base">{followCounts.followers}</strong>
              <span className="text-muted text-xs">followers</span>
            </Link>
            <Link href={`/u/${user.username}/following`} className="flex flex-col items-center">
              <strong className="text-base">{followCounts.following}</strong>
              <span className="text-muted text-xs">following</span>
            </Link>
          </div>
        </div>

        <h1 className="font-semibold text-sm mt-3 flex items-center gap-1.5">
          {user.name}
          {user.isVerifiedFounder && <VerifiedFounderBadge />}
        </h1>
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
              <LinkButton href="/settings" variant="secondary">
                Settings
              </LinkButton>
              {onSignOut && (
                <form action={onSignOut}>
                  <Button type="submit" variant="secondary">
                    Sign out
                  </Button>
                </form>
              )}
            </>
          ) : (
            <>
              <FollowButton
                targetUserId={user.id}
                targetUsername={user.username}
                initialFollowing={!!isFollowing}
                initialPending={!!isPending}
              />
              <MessageButton targetUserId={user.id} />
            </>
          )}
        </div>

        {!isSelf && (
          <div className="mt-3 flex items-center gap-3">
            <ReportButton targetType="user" targetId={user.id} />
            <BlockButton targetUserId={user.id} />
          </div>
        )}
      </div>

      {locked ? (
        <p className="text-sm text-muted text-center px-6 py-10 border-t border-dark/10">
          This account is private. Follow @{user.username} to see their posts and places.
        </p>
      ) : (
        <>
          {isSelf && savedPlaces && savedPlaces.length > 0 && (
            <div className="px-4 pb-4">
              <h2 className="text-xs font-semibold text-muted uppercase tracking-wide mb-2">Saved places</h2>
              <div className="flex gap-2 overflow-x-auto">
                {savedPlaces.map((p) => (
                  <Link
                    key={p.placeId}
                    href={`/restaurant/${p.placeId}`}
                    className="pill bg-cream text-xs font-semibold px-3 py-1.5 whitespace-nowrap shrink-0"
                  >
                    {p.name}
                  </Link>
                ))}
              </div>
            </div>
          )}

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
                      <img
                        src={post.photos[0]}
                        alt={post.dishName ?? post.restaurant.name}
                        className="w-full h-full object-cover"
                      />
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
        </>
      )}
    </main>
  );
}
