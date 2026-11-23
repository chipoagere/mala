"use client";

import { useEffect, useRef, useState } from "react";

type Result = { label: string; lat: number; lng: number };

// Renders inline — the dropdown positions itself under the input via a
// relatively-positioned wrapper. Callers that want it floating over a map
// wrap this in their own `absolute` positioning (see map-client.tsx).
export function LocationSearch({
  onSelect,
  placeholder = "Search any city, address, or place",
  className = "",
}: {
  onSelect: (result: Result) => void;
  placeholder?: string;
  className?: string;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const trimmedQuery = query.trim();

  useEffect(() => {
    if (trimmedQuery.length < 3) return;
    // Nominatim's usage policy caps lookups at ~1/second, so this fires only
    // after a pause in typing rather than on every keystroke — setLoading
    // happens inside the timeout callback (not synchronously in the effect
    // body) since it only reflects state once the debounce window passes.
    const timer = setTimeout(() => {
      setLoading(true);
      fetch(`/api/geocode/search?q=${encodeURIComponent(trimmedQuery)}`)
        .then((res) => res.json())
        .then((data: { results: Result[] }) => setResults(data.results || []))
        .catch(() => setResults([]))
        .finally(() => setLoading(false));
    }, 400);
    return () => clearTimeout(timer);
  }, [trimmedQuery]);

  // Below the 3-character threshold, ignore whatever `results`/`loading`
  // are left over from a previous longer query instead of resetting them
  // (which would mean calling setState synchronously during the effect).
  const visibleResults = trimmedQuery.length >= 3 ? results : [];
  const showLoading = loading && trimmedQuery.length >= 3;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <input
        className="field w-full shadow-sm"
        placeholder={placeholder}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
      />
      {open && trimmedQuery.length >= 3 && (
        <div className="absolute top-full inset-x-0 mt-1 bg-white rounded-lg border border-dark/10 shadow-sm overflow-hidden max-h-64 overflow-y-auto z-10">
          {showLoading ? (
            <p className="text-sm text-muted px-3 py-2">Searching…</p>
          ) : visibleResults.length === 0 ? (
            <p className="text-sm text-muted px-3 py-2">No matches.</p>
          ) : (
            visibleResults.map((r, i) => (
              <button
                key={i}
                type="button"
                className="block w-full text-left px-3 py-2 text-sm hover:bg-cream border-b border-dark/5 last:border-0"
                onClick={() => {
                  onSelect(r);
                  setQuery(r.label);
                  setOpen(false);
                }}
              >
                {r.label}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
