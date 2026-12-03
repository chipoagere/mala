"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { RatingFace } from "@/components/mala-rating-faces";
import { DeletePostButton } from "@/app/(app)/restaurant/[placeId]/delete-post-button";
import { UserAvatar, VerifiedFounderBadge } from "@/components/user-row";
import { MentionText } from "@/components/mention-text";
import { ShareButton } from "@/components/share-button";
import { ReportButton } from "@/components/report-button";
import { likePost, unlikePost, addComment, fetchComments, toggleSaveRestaurant } from "@/lib/actions/engagement-actions";
import { timeAgo } from "@/lib/time";

type Comment = { id: string; body: string; createdAt: string; user: { name: string; username: string; image?: string | null } };

type Post = {
  id: string;
  userId: string;
  rating: number;
  dishName: string | null;
  caption: string | null;
  photos: string[];
  createdAt?: string | Date;
  user: { name: string; username: string; image?: string | null; isVerifiedFounder?: boolean | null };
  restaurant?: { id: string; name: string; placeId: string };
  tags?: { name: string; username: string }[];
  credit?: { photographer: string; photographerUrl: string; source: string } | null;
};

type Engagement = { likeCount: number; commentCount: number; liked: boolean };

// Heart shown briefly over the photo on a double-tap/double-click like —
// purely decorative, fades itself out.
function BurstHeart({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
      <svg width="72" height="72" viewBox="0 0 24 24" fill="white" className="drop-shadow-lg fade-in">
        <path d="M11.645 20.91l-.022-.012a15.247 15.247 0 0 1-.383-.218 25.18 25.18 0 0 1-4.244-3.17C4.688 15.36 2.25 12.174 2.25 8.25 2.25 5.322 4.714 3 7.688 3A5.5 5.5 0 0 1 12 5.052 5.5 5.5 0 0 1 16.312 3c2.974 0 5.438 2.322 5.438 5.25 0 3.925-2.438 7.111-4.739 9.256a25.175 25.175 0 0 1-4.244 3.17 15.247 15.247 0 0 1-.383.219l-.022.012a.752.752 0 0 1-.704 0Z" />
      </svg>
    </div>
  );
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth={1.8}>
      <path d="M11.645 20.91l-.022-.012a15.247 15.247 0 0 1-.383-.218 25.18 25.18 0 0 1-4.244-3.17C4.688 15.36 2.25 12.174 2.25 8.25 2.25 5.322 4.714 3 7.688 3A5.5 5.5 0 0 1 12 5.052 5.5 5.5 0 0 1 16.312 3c2.974 0 5.438 2.322 5.438 5.25 0 3.925-2.438 7.111-4.739 9.256a25.175 25.175 0 0 1-4.244 3.17 15.247 15.247 0 0 1-.383.219l-.022.012a.752.752 0 0 1-.704 0Z" />
    </svg>
  );
}

function CommentIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
      <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 8.4 8.4 0 0 1-3.3-.67L3 21l1.67-6.2A8.4 8.4 0 0 1 4 11.5 8.5 8.5 0 0 1 12.5 3a8.5 8.5 0 0 1 8.5 8.5Z" strokeLinejoin="round" />
    </svg>
  );
}

export function PostCard({
  post,
  showRestaurant = false,
  viewerId,
  engagement,
  savedInitial = false,
}: {
  post: Post;
  showRestaurant?: boolean;
  viewerId?: string | null;
  engagement?: Engagement;
  savedInitial?: boolean;
}) {
  const [liked, setLiked] = useState(engagement?.liked ?? false);
  const [likeCount, setLikeCount] = useState(engagement?.likeCount ?? 0);
  const [saved, setSaved] = useState(savedInitial);
  const [burst, setBurst] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [commentCount, setCommentCount] = useState(engagement?.commentCount ?? 0);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const burstTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTapRef = useRef(0);

  function toggleLike() {
    if (!viewerId) return;
    const next = !liked;
    setLiked(next);
    setLikeCount((c) => c + (next ? 1 : -1));
    startTransition(async () => {
      const result = next ? await likePost(post.id) : await unlikePost(post.id);
      if (result?.error) {
        setLiked(!next);
        setLikeCount((c) => c - (next ? 1 : -1));
      }
    });
  }

  function handleDoubleTap() {
    if (!viewerId || liked) {
      if (burstTimeout.current) clearTimeout(burstTimeout.current);
      setBurst(true);
      burstTimeout.current = setTimeout(() => setBurst(false), 650);
      return;
    }
    toggleLike();
    if (burstTimeout.current) clearTimeout(burstTimeout.current);
    setBurst(true);
    burstTimeout.current = setTimeout(() => setBurst(false), 650);
  }

  // Mobile browsers fire `click` reliably on every tap but don't reliably
  // fire the native `dblclick` event for two quick taps (that's a mouse
  // concept) — so "double-tap to like" needs its own timing check instead
  // of relying on onDoubleClick, which only ever worked with a real mouse.
  function handlePhotoTap() {
    const now = Date.now();
    if (now - lastTapRef.current < 300) {
      lastTapRef.current = 0;
      handleDoubleTap();
    } else {
      lastTapRef.current = now;
    }
  }

  function toggleSave() {
    if (!viewerId || !post.restaurant) return;
    const next = !saved;
    setSaved(next);
    startTransition(async () => {
      const result = await toggleSaveRestaurant(post.restaurant!.id, post.restaurant!.placeId);
      if (result?.error) setSaved(!next);
    });
  }

  async function openComments() {
    const next = !commentsOpen;
    setCommentsOpen(next);
    if (next && comments === null) {
      const rows = await fetchComments(post.id);
      setComments(rows);
    }
  }

  async function handleAddComment(formData: FormData) {
    setCommentError(null);
    const body = String(formData.get("body") || "").trim();
    if (!body) return;
    startTransition(async () => {
      const result = await addComment(post.id, formData);
      if (result?.error) {
        setCommentError(result.error);
        return;
      }
      setCommentCount((c) => c + 1);
      setComments((prev) => [
        ...(prev ?? []),
        { id: `optimistic-${Date.now()}`, body, createdAt: new Date().toISOString(), user: { name: "You", username: "" } },
      ]);
    });
  }

  return (
    <article className="bg-white sm:rounded-xl sm:border sm:border-dark/10">
      <div className="flex items-center gap-2.5 px-3 py-2.5">
        <UserAvatar user={post.user} size={36} />
        <div className="flex-1 min-w-0 leading-tight">
          <Link href={`/u/${post.user.username}`} className="font-semibold text-sm flex items-center gap-1 truncate">
            <span className="truncate">{post.user.name}</span>
            {post.user.isVerifiedFounder && <VerifiedFounderBadge />}
          </Link>
          {showRestaurant && post.restaurant && (
            <Link href={`/restaurant/${post.restaurant.placeId}`} className="text-xs text-muted hover:underline block truncate">
              {post.restaurant.name}
            </Link>
          )}
        </div>
        {post.createdAt && <span className="text-xs text-muted shrink-0">{timeAgo(post.createdAt)}</span>}
        {viewerId === post.userId ? (
          <DeletePostButton postId={post.id} />
        ) : (
          viewerId && <ReportButton targetType="post" targetId={post.id} />
        )}
      </div>

      {post.photos.length > 0 && (
        <div
          className="relative flex overflow-x-auto snap-x snap-mandatory bg-dark/5 select-none"
          onClick={handlePhotoTap}
        >
          {post.photos.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} src={src} alt="" className="w-full aspect-square object-cover snap-center shrink-0" draggable={false} />
          ))}
          <BurstHeart show={burst} />
          {post.credit && (
            <a
              href={post.credit.photographerUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="absolute bottom-1.5 right-2 text-[10px] text-white/90 bg-dark/40 rounded-full px-2 py-0.5 backdrop-blur-sm hover:bg-dark/60"
            >
              Photo: {post.credit.photographer} / {post.credit.source}
            </a>
          )}
        </div>
      )}

      <div className="px-3 pt-2 flex items-center gap-4">
        <button
          type="button"
          onClick={toggleLike}
          disabled={!viewerId || pending}
          className={`flex items-center gap-1.5 ${liked ? "text-dark" : "text-dark/70"} disabled:opacity-60`}
          aria-pressed={liked}
          aria-label="Like"
        >
          <HeartIcon filled={liked} />
          {likeCount > 0 && <span className="text-sm font-medium">{likeCount}</span>}
        </button>
        <button type="button" onClick={openComments} className="flex items-center gap-1.5 text-dark/70" aria-label="Comments">
          <CommentIcon />
          {commentCount > 0 && <span className="text-sm font-medium">{commentCount}</span>}
        </button>
        {post.restaurant && (
          <ShareButton
            title={post.restaurant.name}
            text={`${post.user.name} rated ${post.restaurant.name} ${post.rating}/5 on Mala`}
            path={`/restaurant/${post.restaurant.placeId}`}
          />
        )}
        {viewerId && post.restaurant && (
          <button type="button" onClick={toggleSave} className="ml-auto text-dark/70" aria-label="Save">
            <svg width="20" height="20" viewBox="0 0 24 24" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth={1.8}>
              <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z" strokeLinejoin="round" />
            </svg>
          </button>
        )}
      </div>

      <div className="px-3 pt-1.5 pb-2.5 flex items-start gap-2">
        <RatingFace rating={post.rating} size={24} />
        <div className="flex-1 min-w-0 text-sm">
          {post.dishName && <span className="font-semibold mr-1">{post.dishName}</span>}
          {post.caption && <MentionText text={post.caption} />}
          {post.tags && post.tags.length > 0 && (
            <p className="text-xs text-muted mt-1">
              with{" "}
              {post.tags.map((t, i) => (
                <span key={t.username}>
                  <Link href={`/u/${t.username}`} className="font-medium hover:underline">
                    {t.name}
                  </Link>
                  {i < post.tags!.length - 1 ? ", " : ""}
                </span>
              ))}
            </p>
          )}
        </div>
      </div>

      {commentsOpen && (
        <div className="border-t border-dark/10 px-3 py-2.5 flex flex-col gap-2">
          {comments === null ? (
            <p className="text-xs text-muted">Loading…</p>
          ) : comments.length === 0 ? (
            <p className="text-xs text-muted">No comments yet.</p>
          ) : (
            comments.map((c) => (
              <div key={c.id} className="flex items-start justify-between gap-2">
                <p className="text-sm">
                  <span className="font-semibold mr-1.5">{c.user.name}</span>
                  <MentionText text={c.body} />
                </p>
                {viewerId && viewerId !== post.userId && !c.id.startsWith("optimistic-") && (
                  <ReportButton targetType="comment" targetId={c.id} className="shrink-0" />
                )}
              </div>
            ))
          )}
          {viewerId && (
            <form action={handleAddComment} className="flex items-center gap-2 mt-1">
              <input name="body" placeholder="Add a comment…" className="field flex-1 py-1.5" maxLength={500} />
              <button type="submit" className="text-xs font-semibold text-dark shrink-0">
                Post
              </button>
            </form>
          )}
          {commentError && <p className="text-xs text-dark font-semibold">{commentError}</p>}
        </div>
      )}
    </article>
  );
}
