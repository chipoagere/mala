"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { DEFAULT_CENTER } from "@/lib/geo";
import { buildRestaurantHref } from "@/lib/restaurant-link";
import { LocationSearch } from "@/components/map/location-search";
import { formatDistance, formatPlaceMeta, placeLabelText } from "@/lib/place-labels";
import { SuggestPlaceForm } from "@/components/suggest-place-form";
import { Skeleton } from "@/components/ui/skeleton";

type Place = {
  placeId: string;
  name: string;
  address: string;
  primaryType: string | null;
  lat: number;
  lng: number;
  distanceKm?: number;
  isFeatured?: boolean;
};

export function NewPostClient() {
  const router = useRouter();
  const [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [locationLabel, setLocationLabel] = useState<string | null>(null);
  const [center, setCenter] = useState(DEFAULT_CENTER);
  const [busy, setBusy] = useState(false);

  // A wide radius so every restaurant around wherever we're centered is
  // searchable here, not just the handful within easy walking distance.
  const loadPlaces = useCallback((c: { lat: number; lng: number }) => {
    setCenter(c);
    setLoading(true);
    fetch(`/api/places/search?lat=${c.lat}&lng=${c.lng}&radiusM=20000`)
      .then((res) => res.json())
      .then((data: { places: Place[]; busy?: boolean }) => {
        setPlaces(data.places || []);
        setBusy(!!data.busy);
      })
      .catch(() => setPlaces([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => loadPlaces({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => loadPlaces(DEFAULT_CENTER),
        { timeout: 5000 },
      );
    } else {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      loadPlaces(DEFAULT_CENTER);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return places;
    return places.filter((p) => p.name.toLowerCase().includes(q));
  }, [places, query]);

  return (
    <div className="flex-1 flex flex-col">
      <div className="px-4 py-3 border-b border-dark/10 flex flex-col gap-2">
        <LocationSearch
          placeholder="Search a different city or area"
          onSelect={(r) => {
            setLocationLabel(r.label);
            loadPlaces({ lat: r.lat, lng: r.lng });
          }}
        />
        {locationLabel && <p className="text-xs text-muted truncate">Near {locationLabel}</p>}
        {busy && (
          <p className="text-xs text-muted">Restaurant data is busy right now — showing what we have saved nearby.</p>
        )}
        <input
          className="field w-full"
          placeholder="Search restaurants by name"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="flex-1 flex flex-col divide-y divide-dark/10">
        {loading ? (
          <div className="flex flex-col divide-y divide-dark/10">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="flex flex-col gap-1.5 px-4 py-3">
                <Skeleton className="h-3.5 w-1/2" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            ))}
          </div>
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
              className="flex flex-col items-start px-4 py-3 text-left hover:bg-cream min-w-0 w-full"
            >
              <span className="font-semibold text-sm truncate w-full flex items-center gap-1.5">
                {p.name}
                {p.isFeatured && (
                  <span className="shrink-0 pill bg-cream text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5" style={{ color: "#c6342a" }}>
                    Featured
                  </span>
                )}
              </span>
              <span className="text-xs text-muted truncate w-full">
                {formatPlaceMeta([
                  p.distanceKm != null ? formatDistance(p.distanceKm) : null,
                  p.address,
                  placeLabelText(p.primaryType),
                ])}
              </span>
            </button>
          ))
        )}
      </div>

      <div className="px-4 py-3 border-t border-dark/10">
        <SuggestPlaceForm mode="new" center={center} />
      </div>
    </div>
  );
}
