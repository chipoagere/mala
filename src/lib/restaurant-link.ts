// Builds a restaurant link carrying the place details the caller already
// has (from a search result), so the destination page can create the
// restaurant row even if a fresh single-place lookup is slow or down — see
// restaurantFallbackFromSearchParams in lib/places.ts. No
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

// A restaurant's own shareable claim link — e.g. for a WhatsApp broadcast —
// so it lands directly on the claim form pre-filled for that place. `src`
// tracks which outreach channel produced the claim (see restaurant-actions.ts).
export function buildClaimHref(placeId: string, src?: string) {
  const params = new URLSearchParams({ r: placeId });
  if (src) params.set("src", src);
  return `/restaurants/claim?${params.toString()}`;
}
