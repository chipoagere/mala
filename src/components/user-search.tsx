"use client";

import { useEffect, useState } from "react";
import { UserRow } from "@/components/user-row";
import { FollowButton } from "@/components/follow-button";
import { SkeletonUserRow } from "@/components/ui/skeleton";

type UserResult = { id: string; name: string; username: string; image: string | null; isFollowing: boolean };

export function UserSearch({ currentUserId }: { currentUserId?: string }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<UserResult[]>([]);
  const [loading, setLoading] = useState(false);

  const trimmed = query.trim();

  useEffect(() => {
    if (trimmed.length < 2) return;
    const timer = setTimeout(() => {
      setLoading(true);
      fetch(`/api/users/search?q=${encodeURIComponent(trimmed)}`)
        .then((res) => res.json())
        .then((data: { users: UserResult[] }) => setResults(data.users || []))
        .catch(() => setResults([]))
        .finally(() => setLoading(false));
    }, 300);
    return () => clearTimeout(timer);
  }, [trimmed]);

  // Below the 2-character threshold, ignore leftover results/loading from a
  // previous longer query instead of resetting them synchronously in the effect.
  const visibleResults = trimmed.length >= 2 ? results : [];
  const showLoading = loading && trimmed.length >= 2;

  return (
    <div>
      <input
        className="field w-full"
        placeholder="Search people by name or username"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {trimmed.length >= 2 && (
        <div className="mt-2 divide-y divide-dark/10 border-t border-dark/10">
          {showLoading ? (
            <>
              <SkeletonUserRow />
              <SkeletonUserRow />
            </>
          ) : visibleResults.length === 0 ? (
            <p className="text-sm text-muted px-4 py-3">No people found.</p>
          ) : (
            visibleResults
              .filter((u) => u.id !== currentUserId)
              .map((u) => (
                <UserRow
                  key={u.id}
                  user={u}
                  right={
                    currentUserId && (
                      <FollowButton targetUserId={u.id} targetUsername={u.username} initialFollowing={u.isFollowing} />
                    )
                  }
                />
              ))
          )}
        </div>
      )}
    </div>
  );
}
