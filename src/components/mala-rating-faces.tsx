"use client";

import { MALA_RATINGS, ratingLabel } from "@/lib/mala-rating";

// Minimal numeric rating — no mascot, no colour. A row of five plain
// circles; the chosen (or given) one is solid dark, the rest are outlined.
export function RatingFacePicker({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (rating: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-1">
      {MALA_RATINGS.map((r) => {
        const selected = value === r.value;
        return (
          <button
            key={r.value}
            type="button"
            onClick={() => onChange(r.value)}
            className="flex flex-col items-center gap-1.5 rounded-xl px-2 py-2 transition hover:bg-dark/5"
            aria-pressed={selected}
          >
            <span
              className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-semibold transition ${
                selected ? "bg-dark text-white" : "border border-dark/20 text-dark"
              }`}
            >
              {r.value}
            </span>
            <span className={`text-[10px] font-medium ${selected ? "text-dark" : "text-muted"}`}>{r.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function RatingFace({ rating, size = 28 }: { rating: number; size?: number }) {
  return (
    <span
      style={{ width: size, height: size, fontSize: Math.max(10, size * 0.42) }}
      className="shrink-0 rounded-full bg-dark text-white flex items-center justify-center font-semibold"
      title={ratingLabel(rating)}
    >
      {rating}
    </span>
  );
}

export { ratingLabel };
