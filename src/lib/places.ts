import "server-only";

// Free, keyless restaurant data via OpenStreetMap's Overpass API — no billing
// account required, same OSM ecosystem the map tiles already use.
//
// The public instance is shared infrastructure: it rate-limits/soft-blocks
// by source IP under load, which is common for cloud-hosted apps (AWS/GCP/
// Vercel ranges especially). A single endpoint means a mirror having a bad
// moment reads as "no restaurants here" for every city, everywhere — so
// each query tries these independently-run mirrors in order until one
// actually answers.
const OVERPASS_URLS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
const USER_AGENT = "MalaWebApp/1.0 (contact: see app listing)";

// Thrown only when every mirror genuinely failed (network error, timeout, or
// a non-OK response) — never for a query that legitimately found nothing.
// Callers (lib/queries.ts) use this to fall back to cached data and tell the
// UI Overpass is busy, instead of silently reporting "no restaurants here".
export class OverpassUnavailableError extends Error {
  constructor() {
    super("Overpass is temporarily unavailable.");
    this.name = "OverpassUnavailableError";
  }
}

// The public Overpass instance rate-limits/soft-blocks concurrent traffic
// from a single source (our server's IP) under load, so every query this
// server instance makes — regardless of which user/request triggered it —
// is serialized onto one in-flight request at a time rather than firing
// several in parallel. This is a per-instance queue, not a global one (no
// Redis/shared lock here), but it's the single biggest thing we control for
// "respect Overpass's usage limits" without adding infrastructure.
let overpassQueueTail: Promise<unknown> = Promise.resolve();
function enqueueOverpass<T>(fn: () => Promise<T>): Promise<T> {
  const result = overpassQueueTail.then(fn, fn);
  // Swallow rejections here so one failed query doesn't poison the queue for
  // the next caller — each caller still gets its own real result/rejection
  // via `result`.
  overpassQueueTail = result.catch(() => {});
  return result;
}

// OSM's diet:* tags are opt-in and sparse — most places simply have none —
// so these are only ever shown as "tagged on OpenStreetMap as...", never
// inferred from cuisine or guessed. A place with no tags here may still
// genuinely offer these options; absence isn't a negative signal.
export const DIET_TAGS = ["halal", "kosher", "vegan", "vegetarian", "gluten_free", "lactose_free"] as const;
export type DietTag = (typeof DIET_TAGS)[number];

export type PlaceSummary = {
  placeId: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  primaryType: string | null;
  photoUrl: string | null;
  dietTags: DietTag[];
};

// Reads the basic place details a link already carried in its query string
// (set by buildRestaurantHref below) so getOrCreateRestaurant can create the
// row even if the live Overpass lookup for this one place is slow or down.
export function restaurantFallbackFromSearchParams(searchParams: Record<string, string | string[] | undefined>) {
  const get = (key: string) => {
    const value = searchParams[key];
    return typeof value === "string" ? value : undefined;
  };
  const name = get("name");
  // Many OSM places genuinely have no address tag, so `address` is often
  // legitimately "" — only name and coordinates are required here.
  const address = get("address");
  const lat = Number(get("lat"));
  const lng = Number(get("lng"));
  if (!name || address === undefined || Number.isNaN(lat) || Number.isNaN(lng)) return undefined;
  return { name, address, lat, lng, primaryType: get("type") ?? null };
}

type OverpassElement = {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

// OSM marks these "diet:halal=yes" / "=only" / "=limited" — any value other
// than "no"/"" counts as "tagged as offering this", which is the only claim
// we make (not "every dish" or "verified").
function dietTagsFromTags(tags: Record<string, string> = {}): DietTag[] {
  return DIET_TAGS.filter((diet) => {
    const value = tags[`diet:${diet}`];
    return value !== undefined && value !== "no" && value !== "";
  });
}

function addressFromTags(tags: Record<string, string> = {}) {
  const parts = [
    [tags["addr:housenumber"], tags["addr:street"]].filter(Boolean).join(" "),
    tags["addr:suburb"] || tags["addr:city"],
  ].filter(Boolean);
  return parts.join(", ");
}

function normalize(el: OverpassElement): PlaceSummary | null {
  const lat = el.lat ?? el.center?.lat;
  const lng = el.lon ?? el.center?.lon;
  if (lat == null || lng == null) return null;
  const tags = el.tags ?? {};

  return {
    // No "/" — placeId ends up in a single-segment dynamic route (/restaurant/[placeId]).
    placeId: `${el.type}-${el.id}`,
    name: tags.name ?? "Unnamed restaurant",
    address: addressFromTags(tags) || tags["addr:full"] || "",
    lat,
    lng,
    primaryType: tags.cuisine ?? tags.amenity ?? null,
    photoUrl: null,
    dietTags: dietTagsFromTags(tags),
  };
}

// Kept short on purpose: because every call is serialized behind the one-
// at-a-time queue above, a slow/hanging mirror doesn't just cost its own
// caller time — it holds up every other area someone's waiting on behind
// it. Failing fast (and letting the caller fall back to cache) keeps that
// backlog from compounding when Overpass is struggling.
const MIRROR_TIMEOUT_MS = 6000;

async function overpassQuery(query: string): Promise<OverpassElement[]> {
  return enqueueOverpass(async () => {
    for (const url of OVERPASS_URLS) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "text/plain", "User-Agent": USER_AGENT },
          body: query,
          signal: AbortSignal.timeout(MIRROR_TIMEOUT_MS),
        });
        if (!res.ok) continue;
        const data: { elements?: OverpassElement[] } = await res.json();
        return data.elements ?? [];
      } catch {
        // Try the next mirror.
      }
    }
    throw new OverpassUnavailableError();
  });
}

export async function searchRestaurantsNearby({
  lat,
  lng,
  radiusM = 3000,
}: {
  lat: number;
  lng: number;
  radiusM?: number;
}): Promise<PlaceSummary[]> {
  // Kept under the per-mirror fetch timeout (MIRROR_TIMEOUT_MS) so
  // Overpass's own server-side timeout elapses first, returning whatever it
  // found instead of our client abort cutting it off with nothing.
  const query = `[out:json][timeout:5];
(
  node["amenity"~"^(restaurant|fast_food|cafe)$"](around:${radiusM},${lat},${lng});
  way["amenity"~"^(restaurant|fast_food|cafe)$"](around:${radiusM},${lat},${lng});
);
out center tags 300;`;

  const elements = await overpassQuery(query);
  return elements
    .map(normalize)
    .filter((p): p is PlaceSummary => p !== null && p.name !== "Unnamed restaurant");
}

export async function getPlaceDetails(placeId: string): Promise<PlaceSummary | null> {
  const match = /^(node|way)-(\d+)$/.exec(placeId);
  if (!match) return null;
  const [, type, id] = match;

  // "center" is required even for nodes — Overpass omits coordinates entirely
  // when the only verbosity modifier given is "tags".
  const query =
    type === "node"
      ? `[out:json][timeout:5];node(${id});out center tags;`
      : `[out:json][timeout:5];way(${id});out center tags;`;

  const elements = await overpassQuery(query);
  return elements[0] ? normalize(elements[0]) : null;
}

export type GeocodeResult = { label: string; lat: number; lng: number };

// Free, keyless, worldwide place/address search via OSM's own geocoder —
// lets the map jump to any city or address on Earth instead of only
// wherever geolocation or manual panning lands. Usage policy caps this at
// ~1 request/second, so callers must debounce (see location-search.tsx).
const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";

export async function geocodePlace(query: string): Promise<GeocodeResult[]> {
  const url = `${NOMINATIM_URL}?${new URLSearchParams({ q: query, format: "jsonv2", limit: "5" })}`;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, "Accept-Language": "en" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const data: { display_name: string; lat: string; lon: string }[] = await res.json();
    return data.map((r) => ({ label: r.display_name, lat: Number(r.lat), lng: Number(r.lon) }));
  } catch {
    return [];
  }
}
