import Link from "next/link";
import { PostCard } from "@/components/post-card";
import { auth } from "@/lib/auth";
import { getEngagementForPosts, getSavedRestaurantIdSet, getTagsForPosts, getSuggestedUsers, getTrendingNearby } from "@/lib/queries";
import { UserRow } from "@/components/user-row";
import { FollowButton } from "@/components/follow-button";

type Post = {
  id: string;
  userId: string;
  rating: number;
  dishName: string | null;
  caption: string | null;
  photos: string[];
  createdAt: Date;
  user: { name: string; username: string; image: string | null };
  restaurant: { id: string; name: string; placeId: string };
};

async function EmptyFollowingState({ viewerId }: { viewerId: string }) {
  const [suggestions, trending] = await Promise.all([getSuggestedUsers(viewerId, 5), getTrendingNearby(5, viewerId)]);

  return (
    <div className="flex flex-col gap-6 pt-6">
      <div>
        <p className="text-sm text-muted text-center px-6 mb-3">
          Follow some friends to see their posts here — here are a few people to start with.
        </p>
        <div className="divide-y divide-dark/10 border-t border-dark/10">
          {suggestions.map((user) => (
            <UserRow
              key={user.id}
              user={user}
              right={<FollowButton targetUserId={user.id} targetUsername={user.username} initialFollowing={false} />}
            />
          ))}
        </div>
      </div>

      {trending.length > 0 && (
        <div>
          <h2 className="px-4 text-sm font-semibold text-muted uppercase tracking-wide mb-2">Trending near you</h2>
          <div className="flex flex-col divide-y divide-dark/10 sm:px-4 sm:gap-3 sm:divide-y-0">
            {trending.map((post) => (
              <PostCard key={post.id} post={post} showRestaurant viewerId={viewerId} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export async function FeedTabs({ active, posts }: { active: "following" | "trending"; posts: Post[] }) {
  const session = await auth();
  const viewerId = session?.user?.id;

  const postIds = posts.map((p) => p.id);
  const restaurantIds = [...new Set(posts.map((p) => p.restaurant.id))];
  const [engagementMap, tagsMap, savedSet] = await Promise.all([
    getEngagementForPosts(postIds, viewerId),
    getTagsForPosts(postIds),
    viewerId ? getSavedRestaurantIdSet(viewerId, restaurantIds) : Promise.resolve(new Set<string>()),
  ]);

  return (
    <div className="flex-1 flex flex-col">
      <div className="flex px-4 gap-6 border-b border-dark/10">
        {(["following", "trending"] as const).map((tab) => (
          <Link
            key={tab}
            href={`/feed?tab=${tab}`}
            className={`py-3 text-sm font-semibold border-b-2 -mb-px transition ${
              active === tab ? "border-dark text-dark" : "border-transparent text-muted"
            }`}
          >
            {tab === "following" ? "Following" : "Trending near you"}
          </Link>
        ))}
      </div>

      <div className="flex flex-col divide-y divide-dark/10 sm:px-4 sm:py-4 sm:gap-3 sm:divide-y-0">
        {posts.length === 0 ? (
          active === "following" && viewerId ? (
            <EmptyFollowingState viewerId={viewerId} />
          ) : (
            <p className="text-sm text-muted text-center mt-10">No posts yet — be the first to post nearby.</p>
          )
        ) : (
          posts.map((post) => (
            <PostCard
              key={post.id}
              post={{ ...post, tags: tagsMap.get(post.id) }}
              showRestaurant
              viewerId={viewerId}
              engagement={engagementMap.get(post.id)}
              savedInitial={savedSet.has(post.restaurant.id)}
            />
          ))
        )}
      </div>
    </div>
  );
}
