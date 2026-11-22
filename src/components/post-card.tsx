import Link from "next/link";
import { RatingFace } from "@/components/mala-rating-faces";
import { DeletePostButton } from "@/app/(app)/restaurant/[placeId]/delete-post-button";

type Post = {
  id: string;
  userId: string;
  rating: number;
  dishName: string | null;
  caption: string | null;
  photos: string[];
  user: { name: string; username: string };
  restaurant?: { name: string; placeId: string };
};

export function PostCard({
  post,
  showRestaurant = false,
  viewerId,
}: {
  post: Post;
  showRestaurant?: boolean;
  viewerId?: string | null;
}) {
  return (
    <div className="rounded-3xl bg-white border border-dark/5 shadow-sm p-4 flex gap-3">
      <RatingFace rating={post.rating} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <Link href={`/u/${post.user.username}`} className="font-bold text-sm truncate">
            {post.user.name}
          </Link>
          {viewerId === post.userId && <DeletePostButton postId={post.id} />}
        </div>
        {showRestaurant && post.restaurant && (
          <Link href={`/restaurant/${post.restaurant.placeId}`} className="text-xs text-spice font-bold">
            {post.restaurant.name}
          </Link>
        )}
        {post.dishName && <p className="text-xs text-muted">Ordered: {post.dishName}</p>}
        {post.caption && <p className="text-sm mt-1">{post.caption}</p>}
        {post.photos.length > 0 && (
          <div className="flex gap-1 mt-2 overflow-x-auto">
            {post.photos.map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={i} src={src} alt="" className="h-20 w-20 rounded-xl object-cover shrink-0" />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
