"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { DEFAULT_CENTER } from "@/lib/geo";
import { buildRestaurantHref } from "@/lib/restaurant-link";

type Place = {
  placeId: string;
  name: string;
  address: string;
  primaryType: string | null;
  lat: number;
  lng: number;
};

export function NewPostClient() {
  const router = useRouter();
  const [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const center = { ...DEFAULT_CENTER };
    const load = (c: { lat: number; lng: number }) => {
      // A wide radius so every restaurant in the city is searchable here, not
      // just the handful within easy walking distance.
      fetch(`/api/places/search?lat=${c.lat}&lng=${c.lng}&radiusM=20000`)
        .then((res) => res.json())
        .then((data: { places: Place[] }) => setPlaces(data.places || []))
        .catch(() => setPlaces([]))
        .finally(() => setLoading(false));
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => load({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => load(center),
        { timeout: 5000 },
      );
    } else {
      load(center);
    }
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return places;
    return places.filter((p) => p.name.toLowerCase().includes(q));
  }, [places, query]);

  return (
    <div className="flex-1 flex flex-col">
      <div className="px-4 py-3 border-b border-dark/10">
        <input
          className="field w-full"
          placeholder="Search all restaurants"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="flex-1 flex flex-col divide-y divide-dark/10">
        {loading ? (
          <p className="text-sm text-muted text-center mt-10">Finding restaurants…</p>
        ) : filtered.length === 0 ? (
          <p className="text-sm text-muted text-center mt-10">No restaurants found nearby.</p>
        ) : (
          filtered.map((p) => (
            <button
              key={p.placeId}
              type="button"
              onClick={() =>
                router.push(
                  buildRestaurantHref(
                    "/restaurant",
                    {
                      placeId: p.placeId,
                      name: p.name,
                      address: p.address,
                      lat: p.lat,
                      lng: p.lng,
                      primaryType: p.primaryType,
                    },
                    "/post",
                  ),
                )
              }
              className="flex flex-col items-start px-4 py-3 text-left hover:bg-cream"
            >
              <span className="font-semibold text-sm">{p.name}</span>
              <span className="text-xs text-muted">
                {p.address}
                {p.primaryType ? ` · ${p.primaryType.replaceAll("_", " ")}` : ""}
              </span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
