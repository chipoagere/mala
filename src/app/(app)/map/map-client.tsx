"use client";

import { useCallback, useEffect, useState } from "react";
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

export function MapClient() {
  const [center, setCenter] = useState(DEFAULT_CENTER);
  const [you, setYou] = useState<{ lat: number; lng: number } | null>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(true);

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

  const loadPlaces = useCallback(async (c: { lat: number; lng: number }) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/places/search?lat=${c.lat}&lng=${c.lng}&radiusM=3000`);
      const data: { places: Place[] } = await res.json();
      setPlaces(data.places || []);
    } catch {
      setPlaces([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadPlaces(center);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="absolute inset-0">
      <RestaurantMap
        center={[center.lat, center.lng]}
        you={you ? [you.lat, you.lng] : null}
        markers={places.map((p) => ({
          id: p.placeId,
          name: p.name,
          cuisine: p.primaryType,
          address: p.address,
          lat: p.lat,
          lng: p.lng,
          photo: p.latestPhoto ?? null,
        }))}
        onMove={(c) => {
          setCenter(c);
          loadPlaces(c);
        }}
        linkBase="/restaurant"
      />
      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 w-[min(90vw,22rem)]">
        <LocationSearch
          onSelect={(r) => {
            const c = { lat: r.lat, lng: r.lng };
            setCenter(c);
            loadPlaces(c);
          }}
        />
      </div>
      {loading && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 pill bg-white px-4 py-1.5 text-xs font-semibold shadow-sm">
          Finding restaurants…
        </div>
      )}
    </div>
  );
}
