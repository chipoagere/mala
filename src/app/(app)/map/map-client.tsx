"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RestaurantMap } from "@/components/map";
import { LocationSearch } from "@/components/map/location-search";
import { DEFAULT_CENTER } from "@/lib/geo";

type Place = {
  placeId: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  primaryType: string | null;
  photoUrl: string | null;
  postCount?: number;
  latestPhoto?: string | null;
};

// Below this zoom, the viewport covers too much ground for a restaurant
// search to mean anything (and would ask the places provider for a huge area) — the
// user needs to zoom in to roughly street/neighborhood level first.
const MIN_PIN_ZOOM = 13;
const MOVE_DEBOUNCE_MS = 600;
const MIN_RADIUS_M = 800;
const MAX_RADIUS_M = 15000;

export function MapClient() {
  const [center, setCenter] = useState(DEFAULT_CENTER);
  const [you, setYou] = useState<{ lat: number; lng: number } | null>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(true);
  const [zoomedOut, setZoomedOut] = useState(false);
  const [busy, setBusy] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setYou(coords);
        setCenter(coords);
      },
      () => {},
      { timeout: 5000 },
    );
  }, []);

  const loadPlaces = useCallback(async (c: { lat: number; lng: number }, radiusM: number) => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    try {
      const res = await fetch(`/api/places/search?lat=${c.lat}&lng=${c.lng}&radiusM=${Math.round(radiusM)}`);
      const data: { places: Place[]; busy?: boolean } = await res.json();
      if (requestId !== requestIdRef.current) return; // a newer request already superseded this one
      setPlaces(data.places || []);
      setBusy(!!data.busy);
    } catch {
      if (requestId !== requestIdRef.current) return;
      setPlaces([]);
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadPlaces(center, 3000);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="absolute inset-0">
      <RestaurantMap
        center={[center.lat, center.lng]}
        you={you ? [you.lat, you.lng] : null}
        markers={
          zoomedOut
            ? []
            : places.map((p) => ({
                id: p.placeId,
                name: p.name,
                cuisine: p.primaryType,
                address: p.address,
                lat: p.lat,
                lng: p.lng,
                photo: p.latestPhoto ?? null,
              }))
        }
        onMove={({ lat, lng, zoom, viewportRadiusM }) => {
          setCenter({ lat, lng });

          if (zoom < MIN_PIN_ZOOM) {
            setZoomedOut(true);
            setLoading(false);
            if (debounceRef.current) clearTimeout(debounceRef.current);
            return;
          }
          setZoomedOut(false);

          const radiusM = Math.min(MAX_RADIUS_M, Math.max(MIN_RADIUS_M, viewportRadiusM));
          if (debounceRef.current) clearTimeout(debounceRef.current);
          debounceRef.current = setTimeout(() => {
            void loadPlaces({ lat, lng }, radiusM);
          }, MOVE_DEBOUNCE_MS);
        }}
        linkBase="/restaurant"
      />
      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 w-[min(90vw,22rem)]">
        <LocationSearch
          onSelect={(r) => {
            const c = { lat: r.lat, lng: r.lng };
            setCenter(c);
            setZoomedOut(false);
            void loadPlaces(c, 3000);
          }}
        />
      </div>
      {zoomedOut ? (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 pill bg-white px-4 py-1.5 text-xs font-semibold shadow-sm">
          Zoom in to see restaurants
        </div>
      ) : loading ? (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 pill bg-white px-4 py-1.5 text-xs font-semibold shadow-sm">
          Finding restaurants…
        </div>
      ) : (
        busy && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 pill bg-white px-4 py-1.5 text-xs font-semibold shadow-sm text-center max-w-[80vw]">
            Restaurant data is busy right now — showing what we have saved for this area.
          </div>
        )
      )}
    </div>
  );
}
