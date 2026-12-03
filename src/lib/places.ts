import "server-only";
import { DIET_TAGS, type DietTag } from "@/lib/diet-tags";

// Restaurant data via the Foursquare Places API — chosen to replace OSM's
// Overpass API, whose public instance is shared infrastructure that
// rate-limits/soft-blocks cloud-hosted apps under load (hence the old
// one-at-a-time request queue here). Foursquare's Places API is a dedicated,
// paid-tier-backed service meant for exactly this, so it doesn't need that
// workaround. Needs a free Foursquare developer account + service API key —
// see FOURSQUARE_API_KEY in .env.example.
const FOURSQUARE_BASE_URL = "https://places-api.foursquare.com";
const FOURSQUARE_API_VERSION = "2025-06-17";
// Foursquare's top-level "Dining and Drinking" category — covers
// restaurants, cafes, bars, and fast food in one filter.
const DINING_CATEGORY_ID = "63be6904847c3692a84b9bb5";

function foursquareHeaders() {
  const apiKey = process.env.FOURSQUARE_API_KEY;
  if (!apiKey) throw new Error("FOURSQUARE_API_KEY is not set.");
  return {
    Authorization: `Bearer ${apiKey}`,
    Accept: "application/json",
    "X-Places-Api-Version": FOURSQUARE_API_VERSION,
  };
}

// Thrown only when the Foursquare API genuinely failed (network error,
// timeout, a non-OK response, or a missing API key) — never for a query
// that legitimately found nothing. Callers (lib/queries.ts) use this to fall
// back to cached data and tell the UI the places provider is busy, instead
// of silently reporting "no restaurants here".
export class PlacesProviderUnavailableError extends Error {
  constructor(cause?: unknown) {
    super("The places provider is temporarily unavailable.");
    this.name = "PlacesProviderUnavailableError";
    this.cause = cause;
  }
}

const REQUEST_TIMEOUT_MS = 6000;

async function foursquareFetch<T>(path: string, params: Record<string, string>): Promise<T> {
  const url = `${FOURSQUARE_BASE_URL}${path}?${new URLSearchParams(params)}`;
  try {
    const res = await fetch(url, { headers: foursquareHeaders(), signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    if (!res.ok) throw new PlacesProviderUnavailableError(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof PlacesProviderUnavailableError) throw err;
    throw new PlacesProviderUnavailableError(err);
  }
}

// OSM's diet:* tags (halal/kosher/vegan/...) don't have a Foursquare
// equivalent in the Places API, so results from here never populate this —
// it stays an opt-in signal only ever sourced from actual tagged data, never
// guessed. (Restaurants synced previously from OSM keep whatever dietTags
// they already have — see the merge in lib/queries.ts getOrCreateRestaurant.)
// Re-exported from lib/diet-tags.ts (not server-only) so client components
// can import the list too.
export { DIET_TAGS, type DietTag };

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
// row even if the live lookup for this one place is slow or down.
export function restaurantFallbackFromSearchParams(searchParams: Record<string, string | string[] | undefined>) {
  const get = (key: string) => {
    const value = searchParams[key];
    return typeof value === "string" ? value : undefined;
  };
  const name = get("name");
  // Many places genuinely have no address on file, so `address` is often
  // legitimately "" — only name and coordinates are required here.
  const address = get("address");
  const lat = Number(get("lat"));
  const lng = Number(get("lng"));
  if (!name || address === undefined || Number.isNaN(lat) || Number.isNaN(lng)) return undefined;
  return { name, address, lat, lng, primaryType: get("type") ?? null };
}

type FoursquarePlace = {
  fsq_place_id: string;
  name: string;
  latitude: number;
  longitude: number;
  categories?: { name: string }[];
  location?: { address?: string; formatted_address?: string };
  photos?: { prefix: string; suffix: string }[];
};

// 120px — small enough for the map's circular pins and profile-sized
// thumbnails, which is the only place photoUrl is used today.
const PHOTO_SIZE = 120;

function normalize(p: FoursquarePlace): PlaceSummary {
  const photo = p.photos?.[0];
  return {
    // No "/" — placeId ends up in a single-segment dynamic route (/restaurant/[placeId]).
    placeId: p.fsq_place_id,
    name: p.name,
    address: p.location?.formatted_address ?? p.location?.address ?? "",
    lat: p.latitude,
    lng: p.longitude,
    primaryType: p.categories?.[0]?.name ?? null,
    photoUrl: photo ? `${photo.prefix}${PHOTO_SIZE}${photo.suffix}` : null,
    dietTags: [],
  };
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
  const data = await foursquareFetch<{ results?: FoursquarePlace[] }>("/places/search", {
    ll: `${lat},${lng}`,
    radius: String(Math.min(100_000, Math.round(radiusM))),
    fsq_category_ids: DINING_CATEGORY_ID,
    sort: "DISTANCE",
    limit: "50",
  });
  return (data.results ?? []).map(normalize);
}

export async function getPlaceDetails(placeId: string): Promise<PlaceSummary | null> {
  try {
    const place = await foursquareFetch<FoursquarePlace>(`/places/${encodeURIComponent(placeId)}`, {});
    return normalize(place);
  } catch {
    return null;
  }
}

export type GeocodeResult = { label: string; lat: number; lng: number };

// Free, keyless, worldwide place/address search via OSM's own geocoder —
// lets the map jump to any city or address on Earth instead of only
// wherever geolocation or manual panning lands. Usage policy caps this at
// ~1 request/second, so callers must debounce (see location-search.tsx).
// Kept on OSM/Nominatim: this is city/address lookup, not restaurant data,
// and isn't the piece that was struggling.
const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const USER_AGENT = "MalaWebApp/1.0 (contact: see app listing)";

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
