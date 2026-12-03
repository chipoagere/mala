// Shared with client components (e.g. the restaurant owner dashboard's diet
// checkboxes) — kept out of lib/places.ts because that file is server-only.
export const DIET_TAGS = ["halal", "kosher", "vegan", "vegetarian", "gluten_free", "lactose_free"] as const;
export type DietTag = (typeof DIET_TAGS)[number];
