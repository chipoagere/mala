export const MALA_RATINGS: { value: number; label: string }[] = [
  { value: 1, label: "Not again" },
  { value: 2, label: "Meh" },
  { value: 3, label: "Good" },
  { value: 4, label: "So tasty" },
  { value: 5, label: "Mind blown" },
];

export function ratingLabel(rating: number): string {
  return MALA_RATINGS.find((r) => r.value === rating)?.label ?? "";
}
