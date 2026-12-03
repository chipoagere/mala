"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { UserAvatar, VerifiedFounderBadge } from "@/components/user-row";
import { MentionText } from "@/components/mention-text";
import { likeMinute, unlikeMinute } from "@/lib/actions/minute-actions";

export type Minute = {
  id: string;
  videoUrl: string;
  thumbnailUrl: string | null;
  caption: string | null;
  user: { id: string; name: string; username: string; image?: string | null; isVerifiedFounder?: boolean | null };
  restaurant: { id: string; name: string; placeId: string } | null;
  engagement: { likeCount: number; liked: boolean };
};

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth={1.8}>
      <path d="M11.645 20.91l-.022-.012a15.247 15.247 0 0 1-.383-.218 25.18 25.18 0 0 1-4.244-3.17C4.688 15.36 2.25 12.174 2.25 8.25 2.25 5.322 4.714 3 7.688 3A5.5 5.5 0 0 1 12 5.052 5.5 5.5 0 0 1 16.312 3c2.974 0 5.438 2.322 5.438 5.25 0 3.925-2.438 7.111-4.739 9.256a25.175 25.175 0 0 1-4.244 3.17 15.247 15.247 0 0 1-.383.219l-.022.012a.752.752 0 0 1-.704 0Z" />
    </svg>
  );
}

function BurstHeart({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
      <svg width="88" height="88" viewBox="0 0 24 24" fill="white" className="drop-shadow-lg fade-in">
        <path d="M11.645 20.91l-.022-.012a15.247 15.247 0 0 1-.383-.218 25.18 25.18 0 0 1-4.244-3.17C4.688 15.36 2.25 12.174 2.25 8.25 2.25 5.322 4.714 3 7.688 3A5.5 5.5 0 0 1 12 5.052 5.5 5.5 0 0 1 16.312 3c2.974 0 5.438 2.322 5.438 5.25 0 3.925-2.438 7.111-4.739 9.256a25.175 25.175 0 0 1-4.244 3.17 15.247 15.247 0 0 1-.383.219l-.022.012a.752.752 0 0 1-.704 0Z" />
      </svg>
    </div>
  );
}

// One full-screen, snap-to vertical slide. Plays only while scrolled into
// view (IntersectionObserver) — there's no point decoding video the viewer
// has already scrolled past.
export function MinuteCard({ minute, viewerId }: { minute: Minute; viewerId?: string | null }) {
  const [liked, setLiked] = useState(minute.engagement.liked);
  const [likeCount, setLikeCount] = useState(minute.engagement.likeCount);
  const [burst, setBurst] = useState(false);
  const [muted, setMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const burstTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTapRef = useRef(0);

  useEffect(() => {
    const video = videoRef.current;
    const container = containerRef.current;
    if (!video || !container) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) video.play().catch(() => {});
        else video.pause();
      },
      { threshold: 0.6 },
    );
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  function toggleLike() {
    if (!viewerId) return;
    const next = !liked;
    setLiked(next);
    setLikeCount((c) => c + (next ? 1 : -1));
    (next ? likeMinute(minute.id) : unlikeMinute(minute.id)).then((result) => {
      if (result?.error) {
        setLiked(!next);
        setLikeCount((c) => c - (next ? 1 : -1));
      }
    });
  }

  function handleDoubleTap() {
    if (viewerId && !liked) toggleLike();
    if (burstTimeout.current) clearTimeout(burstTimeout.current);
    setBurst(true);
    burstTimeout.current = setTimeout(() => setBurst(false), 650);
  }

  function handleTap() {
    const now = Date.now();
    if (now - lastTapRef.current < 300) {
      lastTapRef.current = 0;
      handleDoubleTap();
    } else {
      lastTapRef.current = now;
      const video = videoRef.current;
      if (!video) return;
      if (video.paused) video.play().catch(() => {});
      else video.pause();
    }
  }

  return (
    <div ref={containerRef} className="relative h-full w-full snap-start shrink-0 bg-black overflow-hidden">
      <video
        ref={videoRef}
        src={minute.videoUrl}
        poster={minute.thumbnailUrl ?? undefined}
        className="h-full w-full object-cover"
        loop
        muted={muted}
        playsInline
        onClick={handleTap}
      />
      <BurstHeart show={burst} />

      <button
        type="button"
        onClick={() => setMuted((m) => !m)}
        className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-black/40 text-white flex items-center justify-center text-xs font-semibold"
        aria-label={muted ? "Unmute" : "Mute"}
      >
        {muted ? "🔇" : "🔊"}
      </button>

      <div className="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-3 p-4 pb-6 bg-gradient-to-t from-black/70 via-black/20 to-transparent text-white">
        <div className="flex-1 min-w-0">
          <Link href={`/u/${minute.user.username}`} className="flex items-center gap-2 mb-1.5">
            <UserAvatar user={minute.user} size={30} />
            <span className="font-semibold text-sm">{minute.user.name}</span>
            {minute.user.isVerifiedFounder && <VerifiedFounderBadge className="text-white" />}
          </Link>
          {minute.restaurant && (
            <Link href={`/restaurant/${minute.restaurant.placeId}`} className="text-xs underline block truncate">
              📍 {minute.restaurant.name}
            </Link>
          )}
          {minute.caption && (
            <p className="text-sm mt-1 line-clamp-2">
              <MentionText text={minute.caption} />
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={toggleLike}
          disabled={!viewerId}
          className="flex flex-col items-center gap-1 shrink-0 disabled:opacity-60"
          aria-pressed={liked}
          aria-label="Like"
        >
          <span className={liked ? "text-[color:#f4692b]" : "text-white"}>
            <HeartIcon filled={liked} />
          </span>
          <span className="text-xs font-semibold">{likeCount}</span>
        </button>
      </div>
    </div>
  );
}
