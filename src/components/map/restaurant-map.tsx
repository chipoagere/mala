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
// basemap (no account, no rate limits, no CARTO-style key gate). We keep its
// geometry/label layout (that's the "Google Maps-clean" part) and only
// recolor it below to the app's cream/orange/red palette.
const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &middot; <a href="https://openfreemap.org">OpenFreeMap</a>';

// Recolors Liberty's layers in place (same geometry, widths, and label
// placement — only fill/line/text colors change) so the map reads as "Mala"
// rather than a generic grey/blue basemap. Water stays a muted, desaturated
// teal rather than true orange/red: recognizable-as-water is a legibility
// requirement Google Maps itself doesn't break, even in a themed palette.
function applyWarmTheme(map: MapLibreMap) {
  const set = (id: string, prop: string, value: string) => {
    if (!map.getLayer(id)) return;
    // setPaintProperty's typing wants a literal keyof-AllPaintProperties, but
    // these layer ids and paint prop names are only known at runtime (we're
    // recoloring whatever Liberty happens to ship for them).
    (map.setPaintProperty as (id: string, name: string, value: unknown) => void)(id, prop, value);
  };

  set("background", "background-color", "#fbf1e2");
  set("natural_earth", "raster-opacity", "0.15");

  // Parks, woods, grass, cemeteries — muted warm sage rather than Liberty's green.
  for (const id of ["park", "landuse_residential", "landcover_wood", "landcover_grass", "landcover_wetland", "landuse_cemetery"]) {
    set(id, "fill-color", "#e4d9b3");
  }
  set("park_outline", "line-color", "#cdbd84");
  for (const id of ["landuse_pitch", "landuse_track"]) set(id, "fill-color", "#ecdcc0");
  for (const id of ["landuse_hospital", "landuse_school"]) set(id, "fill-color", "#f6e3cd");
  set("landcover_sand", "fill-color", "#f3e4c8");
  set("landcover_ice", "fill-color", "#f7ecd9");

  // Water: a muted warm-teal, not the stock bright blue, but still legibly water.
  for (const id of ["water", "waterway_tunnel", "waterway_river", "waterway_other"]) {
    set(id, id === "water" ? "fill-color" : "line-color", "#bcd6cd");
  }
  set("water_name_point_label", "text-color", "#5c7d73");
  set("water_name_line_label", "text-color", "#5c7d73");

  for (const id of ["aeroway_fill"]) set(id, "fill-color", "#f0e2cb");
  for (const id of ["aeroway_runway", "aeroway_taxiway"]) set(id, "line-color", "#d8c6a6");

  // Roads, by class, across their tunnel/road/bridge variants: motorways get
  // the boldest red, down through orange, tan, and plain cream for minor streets.
  const roadColor: Record<string, string> = {
    motorway: "#d8491f",
    motorway_link: "#d8491f",
    trunk_primary: "#f08a3c",
    secondary_tertiary: "#f5c384",
    minor: "#ffffff",
    link: "#ffffff",
    service_track: "#f3e6cf",
    street: "#ffffff",
    path_pedestrian: "#f3e6cf",
  };
  const roadCasing: Record<string, string> = {
    motorway: "#8c2c10",
    motorway_link: "#8c2c10",
    trunk_primary: "#c96a2a",
    secondary_tertiary: "#dba968",
    minor: "#e6d2ad",
    link: "#e6d2ad",
    service_track: "#dfc9a3",
    street: "#e6d2ad",
    path_pedestrian: "#dfc9a3",
  };
  for (const prefix of ["tunnel", "road", "bridge"]) {
    for (const cls of Object.keys(roadColor)) {
      set(`${prefix}_${cls}`, "line-color", roadColor[cls]);
      set(`${prefix}_${cls}_casing`, "line-color", roadCasing[cls]);
    }
    for (const rail of ["major_rail", "transit_rail"]) {
      set(`${prefix}_${rail}`, "line-color", "#b8a383");
      set(`${prefix}_${rail}_hatching`, "line-color", "#b8a383");
    }
  }

  set("building", "fill-color", "#f3ddbe");

  for (const id of ["boundary_2", "boundary_3", "boundary_disputed"]) set(id, "line-color", "#c6342a");

  // Labels: warm ink with a cream halo instead of pure black-on-white.
  const labelLayers = [
    "label_other",
    "label_village",
    "label_town",
    "label_state",
    "label_city",
    "label_city_capital",
    "label_country_3",
    "label_country_2",
    "label_country_1",
    "highway-name-path",
    "highway-name-minor",
    "highway-name-major",
    "airport",
    "poi_r20",
    "poi_r7",
    "poi_r1",
    "poi_transit",
  ];
  for (const id of labelLayers) {
    set(id, "text-color", "#3a2512");
    set(id, "text-halo-color", "#fbf1e2");
  }
}

// Reset for the markers below: they're real <button> elements (not <div>s)
// so they're keyboard-focusable and fire "click" on Enter/Space for free —
// but that means clearing the browser's default button chrome so they still
// look like plain pins.
const BUTTON_RESET = "appearance:none;padding:0;border:none;font-family:inherit;";

// Small, minimal pin: a plain dark dot with a white ring. No emoji, no colour.
function dotPinElement(active: boolean, label: string) {
  const el = document.createElement("button");
  el.type = "button";
  el.setAttribute("aria-label", label);
  el.style.cssText = [
    BUTTON_RESET,
    "width:14px",
    "height:14px",
    "border-radius:50%",
    "border:2.5px solid white",
    "box-shadow:0 1px 4px rgba(0,0,0,.35)",
    `background:${active ? "#c6342a" : "#f4692b"}`,
    `transform:scale(${active ? 1.3 : 1})`,
    "cursor:pointer",
  ].join(";");
  return el;
}

// A place with posts gets a tiny circular photo instead of a plain dot, so
// the map reads like a grid of what people have actually eaten nearby.
function photoPinElement(photoUrl: string, active: boolean, label: string) {
  const el = document.createElement("button");
  el.type = "button";
  el.setAttribute("aria-label", label);
  el.style.cssText = [
    BUTTON_RESET,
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
  const el = document.createElement("button");
  el.type = "button";
  el.setAttribute("aria-label", `${count} restaurants here — zoom in to see them`);
  const size = Math.min(44, 26 + count * 2);
  el.style.cssText = [
    BUTTON_RESET,
    `width:${size}px`,
    `height:${size}px`,
    "border-radius:50%",
    "background:#c6342a",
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
  el.setAttribute("aria-hidden", "true");
  el.style.cssText =
    "width:16px;height:16px;border-radius:50%;border:3px solid white;box-shadow:0 1px 4px rgba(0,0,0,.4);background:#2a1708;";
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
          // Keyboard users just activated the pin button — carry focus into
          // the popup's link so the place can be opened without hunting for
          // it via Tab.
          link.focus();
        });

        const label = `${m.name}${cuisineLabel ? `, ${cuisineLabel}` : ""}`;
        const el = m.photo ? photoPinElement(m.photo, active, label) : dotPinElement(active, label);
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
    map.on("load", () => applyWarmTheme(map));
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
