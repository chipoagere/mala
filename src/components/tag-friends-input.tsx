"use client";

import { useEffect, useState } from "react";

type UserResult = { id: string; name: string; username: string };

// Lightweight "tag friends" picker: search by name/username, tap to add a
// chip. Each chosen username becomes a hidden `tags` field the post form
// submits alongside everything else.
export function TagFriendsInput() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<UserResult[]>([]);
  const [selected, setSelected] = useState<UserResult[]>([]);

  const trimmed = query.trim();

  useEffect(() => {
    if (trimmed.length < 2) return;
    const timer = setTimeout(() => {
      fetch(`/api/users/search?q=${encodeURIComponent(trimmed)}`)
        .then((res) => res.json())
        .then((data: { users: UserResult[] }) => setResults(data.users || []))
        .catch(() => setResults([]));
    }, 300);
    return () => clearTimeout(timer);
  }, [trimmed]);

  const visibleResults = trimmed.length >= 2 ? results : [];
  const selectedUsernames = new Set(selected.map((u) => u.username));

  return (
    <div>
      {selected.map((u) => (
        <input key={u.id} type="hidden" name="tags" value={u.username} />
      ))}
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-2">
          {selected.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => setSelected((prev) => prev.filter((s) => s.id !== u.id))}
              className="pill bg-cream text-xs font-semibold px-2.5 py-1 flex items-center gap-1"
            >
              {u.name} ×
            </button>
          ))}
        </div>
      )}
      <input
        className="field w-full"
        placeholder="Tag friends who were with you"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {visibleResults.length > 0 && (
        <div className="mt-1 border border-dark/10 rounded-lg overflow-hidden">
          {visibleResults
            .filter((u) => !selectedUsernames.has(u.username))
            .map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => {
                  setSelected((prev) => [...prev, u]);
                  setQuery("");
                  setResults([]);
                }}
                className="block w-full text-left px-3 py-2 text-sm hover:bg-cream border-b border-dark/5 last:border-0"
              >
                {u.name} <span className="text-muted">@{u.username}</span>
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
