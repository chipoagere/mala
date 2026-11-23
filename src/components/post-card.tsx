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

function Avatar({ name }: { name: string }) {
  return (
    <div className="w-9 h-9 rounded-full shrink-0 bg-gradient-to-br from-gold via-spice to-spice-dark p-[2px]">
      <div className="w-full h-full rounded-full bg-white flex items-center justify-center text-xs font-semibold text-dark">
        {name.charAt(0).toUpperCase()}
      </div>
    </div>
  );
}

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
    <article className="bg-white sm:rounded-xl sm:border sm:border-dark/10">
      <div className="flex items-center gap-2.5 px-3 py-2.5">
        <Avatar name={post.user.name} />
        <div className="flex-1 min-w-0 leading-tight">
          <Link href={`/u/${post.user.username}`} className="font-semibold text-sm block truncate">
            {post.user.name}
          </Link>
          {showRestaurant && post.restaurant && (
            <Link href={`/restaurant/${post.restaurant.placeId}`} className="text-xs text-muted hover:underline block truncate">
              {post.restaurant.name}
            </Link>
          )}
        </div>
        {viewerId === post.userId && <DeletePostButton postId={post.id} />}
      </div>

      {post.photos.length > 0 && (
        <div className="flex overflow-x-auto snap-x snap-mandatory bg-dark/5">
          {post.photos.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={i}
              src={src}
              alt=""
              className="w-full aspect-square object-cover snap-center shrink-0"
            />
          ))}
        </div>
      )}

      <div className="px-3 py-2.5 flex items-start gap-2">
        <RatingFace rating={post.rating} size={26} />
        <div className="flex-1 min-w-0 text-sm">
          {post.dishName && <span className="font-semibold mr-1">{post.dishName}</span>}
          {post.caption && <span>{post.caption}</span>}
        </div>
      </div>
    </article>
  );
}
