"use client";

import { MalaMascot } from "@/components/mascot";
import { MALA_RATINGS, ratingExpression, ratingLabel } from "@/lib/mala-rating";

export function RatingFacePicker({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (rating: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-1">
      {MALA_RATINGS.map((r) => (
        <button
          key={r.value}
          type="button"
          onClick={() => onChange(r.value)}
          className={`flex flex-col items-center gap-1 rounded-2xl px-2 py-2 transition ${
            value === r.value ? "bg-spice/10 ring-2 ring-spice" : "hover:bg-dark/5"
          }`}
          aria-pressed={value === r.value}
        >
          <MalaMascot expression={r.expression} size={44} />
          <span className="text-[10px] font-semibold text-muted">{r.label}</span>
        </button>
      ))}
    </div>
  );
}

export function RatingFace({ rating, size = 28 }: { rating: number; size?: number }) {
  return <MalaMascot expression={ratingExpression(rating)} size={size} className="shrink-0" />;
}

export { ratingLabel };
