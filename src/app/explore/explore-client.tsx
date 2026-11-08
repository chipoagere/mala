"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { RestaurantMap } from "@/components/map";
import { HalalBadge } from "@/components/halal-badge";
import { HeaderActions } from "@/components/header-actions-client";
import { haversineKm, DEFAULT_CENTER } from "@/lib/geo";
import type { HalalAnswer } from "@/db/schema";

type Restaurant = {
  id: string;
  name: string;
  cuisine: string;
  area: string;
  address: string;
  lat: number | null;
  lng: number | null;
  malaQuote: string | null;
  moods: string[];
  halal: HalalAnswer;
  photoUrl: string | null;
};

export function ExploreClient({ restaurants }: { restaurants: Restaurant[] }) {
  const [moods, setMoods] = useState<string[]>([]);
  const [distance, setDistance] = useState(10);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    // Reads must happen client-side only (no localStorage during SSR), so this
    // one-time hydration from storage intentionally sets state inside an effect.
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMoods(JSON.parse(localStorage.getItem("mala:moods") || "[]"));
       
      setDistance(Number(localStorage.getItem("mala:distance") || 10));
       
      setCoords(JSON.parse(localStorage.getItem("mala:coords") || "null"));
    } catch {}
  }, []);

  const center = coords ?? DEFAULT_CENTER;

  const filtered = useMemo(() => {
    return restaurants
      .map((r) => {
        const dist = r.lat != null && r.lng != null ? haversineKm(center, { lat: r.lat, lng: r.lng }) : null;
        return { ...r, dist };
      })
      .filter((r) => (r.dist == null ? true : r.dist <= distance))
      .filter((r) => (moods.length === 0 ? true : r.moods.some((m) => moods.includes(m))))
      .sort((a, b) => (a.dist ?? 999) - (b.dist ?? 999));
  }, [restaurants, moods, distance, center]);

  const markers = filtered.filter((r) => r.lat != null && r.lng != null) as (Restaurant & {
    lat: number;
    lng: number;
    dist: number | null;
  })[];

  return (
    <main className="flex-1 flex flex-col">
      <div className="flex items-center justify-between px-4 py-3">
        <Link href="/mood" className="text-sm font-bold text-muted">
          ← change mood
        </Link>
        <HeaderActions />
      </div>

      <div className="h-[42vh] px-4">
        <RestaurantMap
          center={[center.lat, center.lng]}
          you={coords ? [coords.lat, coords.lng] : null}
          markers={markers.map((m) => ({ id: m.id, name: m.name, cuisine: m.cuisine, lat: m.lat, lng: m.lng }))}
          activeId={activeId}
        />
      </div>

      <div className="flex-1 overflow-x-auto px-4 py-4">
        {filtered.length === 0 ? (
          <p className="text-center text-muted text-sm mt-10">
            Nothing vetted in that range yet — try widening your distance or moods.
          </p>
        ) : (
          <div className="flex gap-3 overflow-x-auto pb-2 snap-x">
            {filtered.map((r) => (
              <Link
                key={r.id}
                href={`/explore/${r.id}`}
                onMouseEnter={() => setActiveId(r.id)}
                className="snap-start shrink-0 w-64 rounded-3xl bg-white border border-dark/5 shadow-sm overflow-hidden"
              >
                <div className="h-28 bg-dark/5 flex items-center justify-center text-3xl">
                  {r.photoUrl ? (
                    <img src={r.photoUrl} alt={r.name} className="w-full h-full object-cover" />
                  ) : (
                    "🍽️"
                  )}
                </div>
                <div className="p-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-extrabold text-sm">{r.name}</h3>
                    {r.dist != null && (
                      <span className="text-xs text-muted shrink-0">{r.dist.toFixed(1)} km</span>
                    )}
                  </div>
                  <p className="text-xs text-muted">{r.cuisine} · {r.area}</p>
                  <div className="mt-2">
                    <HalalBadge halal={r.halal} />
                  </div>
                  {r.malaQuote && <p className="text-xs italic mt-2 text-dark/70">&ldquo;{r.malaQuote}&rdquo;</p>}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
