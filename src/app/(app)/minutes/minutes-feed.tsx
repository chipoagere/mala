"use client";

import Link from "next/link";
import { MinuteCard, type Minute } from "@/components/minute-card";

export function MinutesFeed({ minutes, viewerId }: { minutes: Minute[]; viewerId?: string | null }) {
  return (
    <div className="relative flex-1">
      <Link
        href="/minutes/new"
        className="fixed z-20 bottom-20 left-1/2 -translate-x-1/2 w-12 h-12 rounded-full flex items-center justify-center text-white text-2xl font-semibold shadow-lg"
        style={{ background: "#f4692b" }}
        aria-label="Post a Minute"
      >
        +
      </Link>

      {minutes.length === 0 ? (
        <div className="h-[calc(100dvh-4rem)] flex flex-col items-center justify-center text-center gap-2 px-6 text-white">
          <p className="font-semibold">No Minutes yet.</p>
          <p className="text-sm text-white/70">Be the first to post a quick clip from somewhere you&apos;re eating.</p>
        </div>
      ) : (
        <div className="h-[calc(100dvh-4rem)] overflow-y-auto snap-y snap-mandatory">
          {minutes.map((m) => (
            <div key={m.id} className="h-full w-full snap-start">
              <MinuteCard minute={m} viewerId={viewerId} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
