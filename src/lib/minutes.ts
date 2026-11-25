// Pure helpers only (no DB/server APIs) so MAX_VIDEO_BYTES is importable
// from the client upload form as well as server code.
import { placeLabels } from "@/lib/place-labels";
import type { restaurants } from "@/db/schema";

// Videos upload directly from the browser to Vercel Blob (see
// /api/minutes/upload), bypassing the ~4.5MB server-function body limit —
// this cap just rejects absurd files before we hand out an upload token.
export const MAX_VIDEO_BYTES = 80 * 1024 * 1024; // 80MB, generous for a 60s clip at phone-camera bitrates

// Tokens used only to rank "more like this" in the for-you feed (see
// getMinutesForYou in lib/queries.ts) — never shown to users as a claim.
export function buildMinuteTags({
  restaurant,
  caption,
}: {
  restaurant?: Pick<typeof restaurants.$inferSelect, "primaryType" | "dietTags"> | null;
  caption?: string | null;
}): string[] {
  const tags = new Set<string>();

  if (restaurant) {
    for (const label of placeLabels(restaurant.primaryType, 5)) tags.add(label.toLowerCase());
    for (const diet of (restaurant.dietTags as string[] | null) ?? []) tags.add(diet.toLowerCase());
  }

  if (caption) {
    const hashtags = caption.match(/#[a-z0-9_]+/gi) ?? [];
    for (const h of hashtags) tags.add(h.slice(1).toLowerCase());
  }

  return [...tags];
}
