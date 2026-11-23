"use client";

import "leaflet/dist/leaflet.css";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import { useEffect } from "react";
import Link from "next/link";
import { buildRestaurantHref } from "@/lib/restaurant-link";

const pin = (active: boolean) =>
  L.divIcon({
    html: `<div style="background:${active ? "#0095F6" : "#262626"};width:30px;height:30px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,.3)"><span style="transform:rotate(45deg);color:white;font-size:14px">🍽</span></div>`,
    className: "",
    iconSize: [30, 30],
    iconAnchor: [15, 30],
  });

const youPin = L.divIcon({
  html: `<div style="background:#0095F6;width:16px;height:16px;border-radius:50%;border:3px solid white;box-shadow:0 1px 4px rgba(0,0,0,.4)"></div>`,
  className: "",
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

function Recenter({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom());
  }, [center, map]);
  return null;
}

function MoveWatcher({ onMove }: { onMove: (center: { lat: number; lng: number }) => void }) {
  const map = useMap();
  useEffect(() => {
    const handler = () => {
      const c = map.getCenter();
      onMove({ lat: c.lat, lng: c.lng });
    };
    map.on("moveend", handler);
    return () => {
      map.off("moveend", handler);
    };
  }, [map, onMove]);
  return null;
}

const MAPTILER_KEY = process.env.NEXT_PUBLIC_MAPTILER_API_KEY;

// Wikimedia's basemap — open, keyless (no account needed, unlike CARTO's
// raster tiles which now gate behind an API key), and a cleaner, lighter
// style than stock OSM Mapnik tiles.
const TILE_URL = MAPTILER_KEY
  ? `https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png?key=${MAPTILER_KEY}`
  : "https://maps.wikimedia.org/osm-intl/{z}/{x}/{y}{r}.png";

const TILE_ATTRIBUTION = MAPTILER_KEY
  ? '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  : 'Wikimedia maps | &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export function RestaurantMap({
  center,
  you,
  markers,
  activeId,
  onMove,
  linkBase = "/restaurant",
}: {
  center: [number, number];
  you?: [number, number] | null;
  markers: {
    id: string;
    name: string;
    cuisine?: string | null;
    address?: string;
    lat: number;
    lng: number;
  }[];
  activeId?: string | null;
  onMove?: (center: { lat: number; lng: number }) => void;
  linkBase?: string;
}) {
  return (
    <MapContainer center={center} zoom={14} className="leaflet-container" scrollWheelZoom>
      <TileLayer attribution={TILE_ATTRIBUTION} url={TILE_URL} subdomains="abcd" detectRetina maxZoom={20} />
      <Recenter center={center} />
      {onMove && <MoveWatcher onMove={onMove} />}
      {you && <Marker position={you} icon={youPin} />}
      {markers.map((m) => (
        <Marker key={m.id} position={[m.lat, m.lng]} icon={pin(m.id === activeId)}>
          <Popup>
            <Link
              href={buildRestaurantHref(linkBase, {
                placeId: m.id,
                name: m.name,
                address: m.address ?? "",
                lat: m.lat,
                lng: m.lng,
                primaryType: m.cuisine,
              })}
              className="font-semibold text-sm"
            >
              {m.name}
            </Link>
            {m.cuisine && <p className="text-xs text-muted">{m.cuisine}</p>}
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
