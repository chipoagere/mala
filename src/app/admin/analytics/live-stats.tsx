"use client";

import { useEffect, useRef, useState } from "react";
import { timeAgo } from "@/lib/time";

type LiveStats = {
  totalSignups: number;
  totalPosts: number;
  signups24h: number;
  posts24h: number;
  signupsLastHour: number;
  postsLastHour: number;
  recentSignups: { id: string; name: string; username: string; createdAt: string }[];
  recentPosts: { id: string; name: string; username: string; restaurantName: string; createdAt: string }[];
};

const POLL_MS = 5000;

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-dark/10 p-4 flex flex-col gap-1">
      <span className="text-2xl font-semibold tabular-nums">{value}</span>
      <span className="text-xs text-muted">{label}</span>
    </div>
  );
}

export function LiveStats({ initial }: { initial: LiveStats }) {
  const [stats, setStats] = useState(initial);
  const [lastUpdated, setLastUpdated] = useState(new Date());
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(paused);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const interval = setInterval(async () => {
      if (pausedRef.current || document.hidden) return;
      try {
        const res = await fetch("/api/admin/live-stats", { cache: "no-store" });
        if (!res.ok) return;
        const data: LiveStats = await res.json();
        setStats(data);
        setLastUpdated(new Date());
      } catch {
        // Transient network blip — next tick retries.
      }
    }, POLL_MS);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-2 text-xs text-muted">
        <span className={`w-1.5 h-1.5 rounded-full ${paused ? "bg-dark/30" : "bg-green-500 animate-pulse"}`} />
        {paused ? "Live updates paused" : `Live · updated ${timeAgo(lastUpdated)} ago`}
        <button type="button" onClick={() => setPaused((p) => !p)} className="ml-auto underline">
          {paused ? "Resume" : "Pause"}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Stat label="Total accounts" value={stats.totalSignups} />
        <Stat label="Total posts" value={stats.totalPosts} />
        <Stat label="Accounts (last hour)" value={stats.signupsLastHour} />
        <Stat label="Posts (last hour)" value={stats.postsLastHour} />
        <Stat label="Accounts (24h)" value={stats.signups24h} />
        <Stat label="Posts (24h)" value={stats.posts24h} />
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <h2 className="text-xs font-semibold text-muted uppercase tracking-wide mb-2">Newest accounts</h2>
          <div className="flex flex-col divide-y divide-dark/10 rounded-xl border border-dark/10 overflow-hidden">
            {stats.recentSignups.length === 0 ? (
              <p className="text-sm text-muted p-3">No accounts yet.</p>
            ) : (
              stats.recentSignups.map((u) => (
                <div key={u.id} className="flex items-center justify-between px-3 py-2 text-sm">
                  <span className="truncate">
                    {u.name} <span className="text-muted">@{u.username}</span>
                  </span>
                  <span className="text-xs text-muted shrink-0 ml-2">{timeAgo(u.createdAt)}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div>
          <h2 className="text-xs font-semibold text-muted uppercase tracking-wide mb-2">Newest posts</h2>
          <div className="flex flex-col divide-y divide-dark/10 rounded-xl border border-dark/10 overflow-hidden">
            {stats.recentPosts.length === 0 ? (
              <p className="text-sm text-muted p-3">No posts yet.</p>
            ) : (
              stats.recentPosts.map((p) => (
                <div key={p.id} className="flex items-center justify-between px-3 py-2 text-sm">
                  <span className="truncate">
                    {p.name} → {p.restaurantName}
                  </span>
                  <span className="text-xs text-muted shrink-0 ml-2">{timeAgo(p.createdAt)}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
