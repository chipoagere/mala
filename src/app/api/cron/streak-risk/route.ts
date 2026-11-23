import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { notifications } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getStreak } from "@/lib/streaks";

// Scheduled (see vercel.json) for Thursday, when getStreak's atRisk check
// starts returning true for anyone who hasn't posted this week — nudges them
// once per risk window rather than every day.
export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization");
  if (process.env.CRON_SECRET && auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const allUsers = await db.query.users.findMany({ columns: { id: true } });

  let notified = 0;
  for (const user of allUsers) {
    const streak = await getStreak(user.id);
    if (!streak.atRisk) continue;

    const alreadyNotifiedThisWeek = await db.query.notifications.findFirst({
      where: and(eq(notifications.userId, user.id), eq(notifications.type, "streak_risk")),
      orderBy: (n, { desc }) => desc(n.createdAt),
    });
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    if (alreadyNotifiedThisWeek && new Date(alreadyNotifiedThisWeek.createdAt).getTime() > sevenDaysAgo) continue;

    await db.insert(notifications).values({ userId: user.id, type: "streak_risk" });
    notified++;
  }

  return NextResponse.json({ notified });
}
