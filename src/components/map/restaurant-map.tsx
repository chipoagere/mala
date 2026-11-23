"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { AttributionControl, config, Map as MapLibreMap, Marker, NavigationControl, Popup } from "maplibre-gl";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { buildRestaurantHref } from "@/lib/restaurant-link";
import { placeLabelText } from "@/lib/place-labels";

// MapLibre normally locates its tile-parsing web worker relative to its own
// bundle's import.meta.url — a path Next's bundler doesn't serve a real file
// at, so the worker 404s ("Worker failed to load"). Pointing it at a
// self-hosted copy (kept in sync with the installed maplibre-gl version;
// see public/maplibre-gl-worker.mjs) sidesteps that entirely.
config.WORKER_URL = "/maplibre-gl-worker.mjs";

// OpenFreeMap's "Liberty" style — a free, keyless, planet-wide vector
// basemap (no account, no rate limits, no CARTO-style key gate) with the
// colorful buildings/parks/water and crisp label rendering that gets it
// closest to a Google Maps look among open options.
const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &middot; <a href="https://openfreemap.org">OpenFreeMap</a>';

function pinElement(active: boolean) {
  const el = document.createElement("div");
  el.style.cssText = [
    "width:30px",
    "height:30px",
    "border-radius:50% 50% 50% 0",
    "transform:rotate(-45deg)",
    "display:flex",
    "align-items:center",
    "justify-content:center",
    "box-shadow:0 2px 6px rgba(0,0,0,.3)",
    `background:${active ? "#0095F6" : "#262626"}`,
    "cursor:pointer",
  ].join(";");
  const span = document.createElement("span");
  span.textContent = "🍽";
  span.style.cssText = "transform:rotate(45deg);font-size:14px;";
  el.appendChild(span);
  return el;
}

function youElement() {
  const el = document.createElement("div");
  el.style.cssText =
    "width:16px;height:16px;border-radius:50%;border:3px solid white;box-shadow:0 1px 4px rgba(0,0,0,.4);background:#0095F6;";
  return el;
}

function escapeHtml(s: string) {
  const map: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return s.replace(/[&<>"']/g, (c) => map[c]);
}

type MarkerData = {
  id: string;
  name: string;
  cuisine?: string | null;
  address?: string;
  lat: number;
  lng: number;
};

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
  markers: MarkerData[];
  activeId?: string | null;
  onMove?: (center: { lat: number; lng: number }) => void;
  linkBase?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const youMarkerRef = useRef<Marker | null>(null);
  const router = useRouter();

  // Latest callbacks/props in refs so the map-init effect (which must run
  // only once) always calls the current version without re-creating the map.
  const onMoveRef = useRef(onMove);
  const routerRef = useRef(router);
  const linkBaseRef = useRef(linkBase);
  useEffect(() => {
    onMoveRef.current = onMove;
    routerRef.current = router;
    linkBaseRef.current = linkBase;
  });

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = new MapLibreMap({
      container: containerRef.current,
      style: STYLE_URL,
      center: [center[1], center[0]],
      zoom: 14,
      attributionControl: false,
    });
    map.addControl(new AttributionControl({ compact: true, customAttribution: ATTRIBUTION }));
    // Bottom-right, not top-left — the search bar sits centered along the top
    // edge and would otherwise sit on top of the zoom buttons on narrow screens.
    map.addControl(new NavigationControl({ showCompass: false }), "bottom-right");
    map.on("moveend", () => {
      const c = map.getCenter();
      onMoveRef.current?.({ lat: c.lat, lng: c.lng });
    });
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    // Skip the jump if we're already there — otherwise this feeds back into
    // the moveend handler below (which reports the new center up to the
    // parent, which passes it back down as this same `center` prop) for an
    // infinite loop, since jumpTo fires moveend even for a no-op move. The
    // threshold (~11m) is loose on purpose: MapLibre's internal Mercator
    // projection round-trips through float32, so getCenter() after a jumpTo
    // can come back with far more drift than float64 equality would allow.
    const current = map.getCenter();
    if (Math.abs(current.lat - center[0]) < 1e-4 && Math.abs(current.lng - center[1]) < 1e-4) return;
    map.jumpTo({ center: [center[1], center[0]] });
  }, [center]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!you) {
      youMarkerRef.current?.remove();
      youMarkerRef.current = null;
      return;
    }
    if (!youMarkerRef.current) youMarkerRef.current = new Marker({ element: youElement() });
    youMarkerRef.current.setLngLat([you[1], you[0]]).addTo(map);
  }, [you]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const added = markers.map((m) => {
      const cuisineLabel = placeLabelText(m.cuisine);
      const popup = new Popup({ offset: 20, closeButton: true }).setHTML(
        `<a href="#" data-restaurant-link class="font-semibold text-sm">${escapeHtml(m.name)}</a>${
          cuisineLabel ? `<p class="text-xs text-muted">${escapeHtml(cuisineLabel)}</p>` : ""
        }`,
      );
      popup.on("open", () => {
        const link = popup.getElement()?.querySelector<HTMLAnchorElement>("[data-restaurant-link]");
        if (!link) return;
        link.onclick = (e: MouseEvent) => {
          e.preventDefault();
          routerRef.current.push(
            buildRestaurantHref(linkBaseRef.current, {
              placeId: m.id,
              name: m.name,
              address: m.address ?? "",
              lat: m.lat,
              lng: m.lng,
              primaryType: m.cuisine,
            }),
          );
        };
      });

      return new Marker({ element: pinElement(m.id === activeId) })
        .setLngLat([m.lng, m.lat])
        .setPopup(popup)
        .addTo(map);
    });

    return () => {
      added.forEach((marker) => marker.remove());
    };
  }, [markers, activeId]);

  return <div ref={containerRef} className="map-container" />;
}
