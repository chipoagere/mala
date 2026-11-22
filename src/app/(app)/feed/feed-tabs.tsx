import Link from "next/link";
import { PostCard } from "@/components/post-card";
import { auth } from "@/lib/auth";

type Post = {
  id: string;
  userId: string;
  rating: number;
  dishName: string | null;
  caption: string | null;
  photos: string[];
  user: { name: string; username: string };
  restaurant: { name: string; placeId: string };
};

export async function FeedTabs({ active, posts }: { active: "following" | "trending"; posts: Post[] }) {
  const session = await auth();

  return (
    <div className="flex-1 flex flex-col">
      <div className="flex px-4 gap-2 border-b border-dark/10">
        {(["following", "trending"] as const).map((tab) => (
          <Link
            key={tab}
            href={`/feed?tab=${tab}`}
            className={`px-3 py-2 text-sm font-bold border-b-2 -mb-px ${
              active === tab ? "border-spice text-spice" : "border-transparent text-muted"
            }`}
          >
            {tab === "following" ? "Following" : "Trending near you"}
          </Link>
        ))}
      </div>

      <div className="px-4 py-4 flex flex-col gap-3">
        {posts.length === 0 ? (
          <p className="text-sm text-muted text-center mt-10">
            {active === "following"
              ? "Follow some friends to see their posts here."
              : "No posts yet — be the first to post nearby."}
          </p>
        ) : (
          posts.map((post) => (
            <PostCard key={post.id} post={post} showRestaurant viewerId={session?.user?.id} />
          ))
        )}
      </div>
    </div>
  );
}
