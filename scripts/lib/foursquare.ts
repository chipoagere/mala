// Minimal Foursquare Places text search for scripts/seed-demo.ts. Mirrors
// the request shape and normalization in src/lib/places.ts (not imported
// directly — that file starts with `import "server-only"`, which only
// resolves under Next's webpack build, not plain tsx/node).
const FOURSQUARE_BASE_URL = "https://places-api.foursquare.com";
const FOURSQUARE_API_VERSION = "2025-06-17";
const DINING_CATEGORY_ID = "63be6904847c3692a84b9bb5";

type FoursquarePlace = {
  fsq_place_id: string;
  name: string;
  latitude: number;
  longitude: number;
  location?: { formatted_address?: string; address?: string };
  categories?: { name: string }[];
};

export type ForeignRestaurant = {
  placeId: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  primaryType: string | null;
};

function normalize(p: FoursquarePlace): ForeignRestaurant {
  return {
    placeId: p.fsq_place_id,
    name: p.name,
    address: p.location?.formatted_address ?? p.location?.address ?? "",
    lat: p.latitude,
    lng: p.longitude,
    primaryType: p.categories?.[0]?.name ?? null,
  };
}

// Searches Foursquare by name near a point, returning the single best match
// (closest result whose name contains the query, case-insensitively) or null
// if nothing close enough came back.
export async function findRestaurantByName(
  name: string,
  near: { lat: number; lng: number },
): Promise<ForeignRestaurant | null> {
  const apiKey = process.env.FOURSQUARE_API_KEY;
  if (!apiKey) {
    console.warn("  FOURSQUARE_API_KEY is not set — can't look up missing restaurants.");
    return null;
  }

  const params = new URLSearchParams({
    query: name,
    ll: `${near.lat},${near.lng}`,
    radius: "30000",
    fsq_category_ids: DINING_CATEGORY_ID,
    sort: "RELEVANCE",
    limit: "5",
  });

  const res = await fetch(`${FOURSQUARE_BASE_URL}/places/search?${params}`, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: "application/json",
      "X-Places-Api-Version": FOURSQUARE_API_VERSION,
    },
  });
  if (!res.ok) {
    console.warn(`  Foursquare search failed for "${name}" (${res.status}).`);
    return null;
  }

  const data = (await res.json()) as { results?: FoursquarePlace[] };
  const results = data.results ?? [];
  const target = name.toLowerCase();
  const match = results.find((r) => r.name.toLowerCase().includes(target.split(" ")[0])) ?? results[0];
  return match ? normalize(match) : null;
}
