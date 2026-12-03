// OSM's `cuisine`/`amenity` tags are raw, semicolon-separated, snake_case
// values meant for machines ("pizza;ice_cream;burger"), not a feed UI. This
// turns them into at most two short, human labels ("Pizza · Burgers").

const LABEL_OVERRIDES: Record<string, string> = {
  bbq: "BBQ",
  ice_cream: "Ice Cream",
  fast_food: "Fast Food",
  coffee_shop: "Coffee",
  cafe: "Cafe",
  pub: "Pub",
  bar: "Bar",
  restaurant: "Restaurant",
  bakery: "Bakery",
  burger: "Burgers",
  pizza: "Pizza",
  sushi: "Sushi",
  chicken: "Chicken",
  sandwich: "Sandwiches",
  noodle: "Noodles",
  seafood: "Seafood",
  steak_house: "Steakhouse",
  chinese: "Chinese",
  italian: "Italian",
  indian: "Indian",
  mexican: "Mexican",
  thai: "Thai",
  japanese: "Japanese",
  vegetarian: "Vegetarian",
  vegan: "Vegan",
  kebab: "Kebab",
  grill: "Grill",
  breakfast: "Breakfast",
  donut: "Donuts",
  juice: "Juice",
};

function titleCase(raw: string) {
  return raw
    .replace(/_/g, " ")
    .trim()
    .split(/\s+/)
    .map((w) => (w.length ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}

function cleanTag(tag: string): string | null {
  const trimmed = tag.trim().toLowerCase();
  if (!trimmed) return null;
  return LABEL_OVERRIDES[trimmed] ?? titleCase(trimmed);
}

// Splits "pizza;ice_cream;burger" (or comma-separated) into clean, deduped,
// at-most-two display labels.
export function placeLabels(raw: string | null | undefined, max = 2): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const part of raw.split(/[;,]/)) {
    const label = cleanTag(part);
    if (!label || seen.has(label)) continue;
    seen.add(label);
    labels.push(label);
    if (labels.length >= max) break;
  }
  return labels;
}

export function placeLabelText(raw: string | null | undefined, max = 2): string {
  return placeLabels(raw, max).join(" · ");
}

export const DIET_TAG_LABELS: Record<string, string> = {
  halal: "Halal",
  kosher: "Kosher",
  vegan: "Vegan",
  vegetarian: "Vegetarian",
  gluten_free: "Gluten-free options",
  lactose_free: "Lactose-free friendly",
};

// Display labels for restaurants.dietTags — sourced only from OpenStreetMap's
// own diet:* tags (see DIET_TAGS in lib/places.ts), never guessed.
export function dietTagLabels(tags: string[] | null | undefined): string[] {
  if (!tags) return [];
  return tags.map((t) => DIET_TAG_LABELS[t] ?? titleCase(t));
}

export function formatDistance(km: number): string {
  if (km < 1) return `${Math.max(1, Math.round(km * 1000))} m`;
  return `${km.toFixed(km < 10 ? 1 : 0)} km`;
}

// Joins address / distance / labels into one meta line, skipping empty
// parts so there's never a leading/orphan " · " (e.g. no address tag).
export function formatPlaceMeta(parts: (string | null | undefined)[]): string {
  return parts.filter((p): p is string => !!p && p.trim().length > 0).join(" · ");
}
