import "server-only";
import { getDb } from "@/db";
import { events, type EventType } from "@/db/schema";
import { logError } from "@/lib/log";

// Fire-and-forget: analytics must never break the feature it's attached to.
export function trackEvent(type: EventType, userId?: string | null) {
  getDb()
    .insert(events)
    .values({ type, userId: userId ?? null })
    .catch((err) => logError("analytics.trackEvent", err, { type }));
}
