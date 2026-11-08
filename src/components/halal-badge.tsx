import type { HalalAnswer } from "@/db/schema";

export function HalalBadge({ halal }: { halal: HalalAnswer }) {
  if (halal === "certified") {
    return (
      <span className="pill inline-flex items-center gap-1 bg-green-700/10 text-green-800 text-xs font-bold px-3 py-1">
        ✓ Halal certified
      </span>
    );
  }
  if (halal === "friendly") {
    return (
      <span className="pill inline-flex items-center gap-1 border border-gold text-gold text-xs font-bold px-3 py-1">
        Halal friendly
      </span>
    );
  }
  return null;
}
