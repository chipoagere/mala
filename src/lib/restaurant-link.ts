// Builds a restaurant link carrying the place details the caller already
// has (from a search result), so the destination page can create the
// restaurant row even if a fresh single-place Overpass lookup is slow or
// down — see restaurantFallbackFromSearchParams in lib/places.ts. No
// "server-only" import here: this needs to run from client components too
// (the map popup, the new-post restaurant picker).
export function buildRestaurantHref(
  base: string,
  place: { placeId: string; name: string; address: string; lat: number; lng: number; primaryType?: string | null },
  subpath = "",
) {
  const params = new URLSearchParams({
    name: place.name,
    address: place.address,
    lat: String(place.lat),
    lng: String(place.lng),
  });
  if (place.primaryType) params.set("type", place.primaryType);
  return `${base}/${place.placeId}${subpath}?${params.toString()}`;
}
