"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { AttributionControl, config, Map as MapLibreMap, Marker, NavigationControl, Popup } from "maplibre-gl";
import { useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { buildRestaurantHref } from "@/lib/restaurant-link";
import { placeLabelText } from "@/lib/place-labels";
import { haversineKm } from "@/lib/geo";

// MapLibre normally locates its tile-parsing web worker relative to its own
// bundle's import.meta.url — a path Next's bundler doesn't serve a real file
// at, so the worker 404s ("Worker failed to load"). Pointing it at a
// self-hosted copy (kept in sync with the installed maplibre-gl version;
// see public/maplibre-gl-worker.mjs) sidesteps that entirely.
config.WORKER_URL = "/maplibre-gl-worker.mjs";

// OpenFreeMap's "Liberty" style — a free, keyless, planet-wide vector
// basemap (no account, no rate limits, no CARTO-style key gate).
const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &middot; <a href="https://openfreemap.org">OpenFreeMap</a>';

// Small, minimal pin: a plain dark dot with a white ring. No emoji, no colour.
function dotPinElement(active: boolean) {
  const el = document.createElement("div");
  el.style.cssText = [
    "width:14px",
    "height:14px",
    "border-radius:50%",
    "border:2.5px solid white",
    "box-shadow:0 1px 4px rgba(0,0,0,.35)",
    `background:${active ? "#1a1a1a" : "#1a1a1a"}`,
    `transform:scale(${active ? 1.3 : 1})`,
    "cursor:pointer",
  ].join(";");
  return el;
}

// A place with posts gets a tiny circular photo instead of a plain dot, so
// the map reads like a grid of what people have actually eaten nearby.
function photoPinElement(photoUrl: string, active: boolean) {
  const el = document.createElement("div");
  el.style.cssText = [
    `width:${active ? 38 : 32}px`,
    `height:${active ? 38 : 32}px`,
    "border-radius:50%",
    "border:2.5px solid white",
    "box-shadow:0 1px 6px rgba(0,0,0,.4)",
    "background-size:cover",
    "background-position:center",
    `background-image:url("${photoUrl.replace(/"/g, "")}")`,
    "cursor:pointer",
    "transition:width .15s,height .15s",
  ].join(";");
  return el;
}

function clusterElement(count: number) {
  const el = document.createElement("div");
  const size = Math.min(44, 26 + count * 2);
  el.style.cssText = [
    `width:${size}px`,
    `height:${size}px`,
    "border-radius:50%",
    "background:#1a1a1a",
    "color:white",
    "display:flex",
    "align-items:center",
    "justify-content:center",
    "font-weight:600",
    "font-size:12px",
    "box-shadow:0 2px 6px rgba(0,0,0,.35)",
    "cursor:pointer",
  ].join(";");
  el.textContent = String(count);
  return el;
}

function youElement() {
  const el = document.createElement("div");
  el.style.cssText =
    "width:16px;height:16px;border-radius:50%;border:3px solid white;box-shadow:0 1px 4px rgba(0,0,0,.4);background:#1a1a1a;";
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
  photo?: string | null;
};

const CLUSTER_PIXEL_RADIUS = 42;

// Greedy pixel-distance clustering, recomputed on every pan/zoom (marker
// positions are DOM elements, not a GL layer, so there's no built-in
// clustering — this keeps overlapping pins readable without one).
function clusterByPixelDistance(map: MapLibreMap, markers: MarkerData[]) {
  const points = markers.map((m) => ({ m, p: map.project([m.lng, m.lat]) }));
  const used = new Array(points.length).fill(false);
  const clusters: { lng: number; lat: number; items: MarkerData[] }[] = [];

  for (let i = 0; i < points.length; i++) {
    if (used[i]) continue;
    used[i] = true;
    const group = [points[i]];
    for (let j = i + 1; j < points.length; j++) {
      if (used[j]) continue;
      const dx = points[i].p.x - points[j].p.x;
      const dy = points[i].p.y - points[j].p.y;
      if (Math.sqrt(dx * dx + dy * dy) < CLUSTER_PIXEL_RADIUS) {
        used[j] = true;
        group.push(points[j]);
      }
    }
    clusters.push({
      lng: group.reduce((s, g) => s + g.m.lng, 0) / group.length,
      lat: group.reduce((s, g) => s + g.m.lat, 0) / group.length,
      items: group.map((g) => g.m),
    });
  }
  return clusters;
}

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
  onMove?: (info: { lat: number; lng: number; zoom: number; viewportRadiusM: number }) => void;
  linkBase?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const youMarkerRef = useRef<Marker | null>(null);
  const placedMarkersRef = useRef<Marker[]>([]);
  const router = useRouter();

  // Latest callbacks/props in refs so the map-init effect (which must run
  // only once) always calls the current version without re-creating the map.
  const onMoveRef = useRef(onMove);
  const routerRef = useRef(router);
  const linkBaseRef = useRef(linkBase);
  const markersRef = useRef(markers);
  const activeIdRef = useRef(activeId);
  useEffect(() => {
    onMoveRef.current = onMove;
    routerRef.current = router;
    linkBaseRef.current = linkBase;
    markersRef.current = markers;
    activeIdRef.current = activeId;
  });

  // Re-clusters and redraws markers for whatever's currently in markersRef —
  // called on data changes and on every pan/zoom (pixel positions shift even
  // when lat/lng doesn't). A stable function (reads everything through refs)
  // so it can be registered once on the map's move/zoom events.
  const renderMarkers = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;

    placedMarkersRef.current.forEach((m) => m.remove());
    placedMarkersRef.current = [];

    const clusters = clusterByPixelDistance(map, markersRef.current);
    for (const cluster of clusters) {
      if (cluster.items.length === 1) {
        const m = cluster.items[0];
        const active = m.id === activeIdRef.current;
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

        const el = m.photo ? photoPinElement(m.photo, active) : dotPinElement(active);
        const marker = new Marker({ element: el }).setLngLat([m.lng, m.lat]).setPopup(popup).addTo(map);
        placedMarkersRef.current.push(marker);
      } else {
        const el = clusterElement(cluster.items.length);
        el.onclick = () => {
          map.flyTo({ center: [cluster.lng, cluster.lat], zoom: map.getZoom() + 2 });
        };
        const marker = new Marker({ element: el }).setLngLat([cluster.lng, cluster.lat]).addTo(map);
        placedMarkersRef.current.push(marker);
      }
    }
  }, []);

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
      const bounds = map.getBounds();
      const ne = bounds.getNorthEast();
      // Approximates the visible area as a circle out to the viewport's
      // corner — not exact (the viewport's a rectangle) but simple, and
      // errs toward fetching slightly more than less.
      const viewportRadiusM = haversineKm({ lat: c.lat, lng: c.lng }, { lat: ne.lat, lng: ne.lng }) * 1000;
      onMoveRef.current?.({ lat: c.lat, lng: c.lng, zoom: map.getZoom(), viewportRadiusM });
    });
    map.on("move", renderMarkers);
    map.on("zoom", renderMarkers);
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
    if (!mapRef.current) return;
    renderMarkers();
    return () => {
      placedMarkersRef.current.forEach((m) => m.remove());
      placedMarkersRef.current = [];
    };
  }, [markers, activeId, renderMarkers]);

  return <div ref={containerRef} className="map-container" />;
}
