import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { restaurants, notifications } from "@/db/schema";
import { and, eq, gte, isNull, lte } from "drizzle-orm";

// Daily (see vercel.json). Reverts expired Featured restaurants to Free, and
// sends a one-time in-app notification 5 days before expiry — there's no
// WhatsApp/email integration in this app yet, so "reminder" here means the
// owner's existing in-app notifications feed, not an actual WhatsApp message.
export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization");
  if (process.env.CRON_SECRET && auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const now = new Date();
  const fiveDaysFromNow = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000);

  const expired = await db.query.restaurants.findMany({
    where: and(eq(restaurants.featured, true), lte(restaurants.featuredUntil, now)),
    columns: { id: true },
  });
  for (const r of expired) {
    await db.update(restaurants).set({ featured: false, featuredReminderSentAt: null }).where(eq(restaurants.id, r.id));
  }

  const expiringSoon = await db.query.restaurants.findMany({
    where: and(
      eq(restaurants.featured, true),
      gte(restaurants.featuredUntil, now),
      lte(restaurants.featuredUntil, fiveDaysFromNow),
      isNull(restaurants.featuredReminderSentAt),
    ),
  });
  let reminded = 0;
  for (const r of expiringSoon) {
    if (!r.ownerId) continue;
    await db.insert(notifications).values({ userId: r.ownerId, type: "featured_expiring" });
    await db.update(restaurants).set({ featuredReminderSentAt: now }).where(eq(restaurants.id, r.id));
    reminded++;
  }

  return NextResponse.json({ expired: expired.length, reminded });
}
