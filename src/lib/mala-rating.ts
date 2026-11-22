import type { Expression } from "@/components/mascot";

export const MALA_RATINGS: { value: number; label: string; expression: Expression }[] = [
  { value: 1, label: "Not again", expression: "sad" },
  { value: 2, label: "Meh", expression: "meh" },
  { value: 3, label: "Good", expression: "happy" },
  { value: 4, label: "So tasty", expression: "tasty" },
  { value: 5, label: "Mind blown", expression: "mindblown" },
];

export function ratingExpression(rating: number): Expression {
  return MALA_RATINGS.find((r) => r.value === rating)?.expression ?? "happy";
}

export function ratingLabel(rating: number): string {
  return MALA_RATINGS.find((r) => r.value === rating)?.label ?? "";
}
