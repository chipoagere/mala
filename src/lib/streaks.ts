import "server-only";
import { getDb } from "@/db";
import { posts } from "@/db/schema";
import { eq } from "drizzle-orm";

function isoWeekKey(date: Date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

function weeksAgoKey(weeksAgo: number) {
  const d = new Date();
  d.setDate(d.getDate() - weeksAgo * 7);
  return isoWeekKey(d);
}

export async function getStreak(userId: string) {
  const db = getDb();
  const rows = await db.query.posts.findMany({
    where: eq(posts.userId, userId),
    columns: { createdAt: true },
  });

  const weeksWithPosts = new Set(rows.map((r) => isoWeekKey(new Date(r.createdAt))));

  let currentWeeks = 0;
  for (let i = 0; i < 520; i++) {
    if (weeksWithPosts.has(weeksAgoKey(i))) {
      currentWeeks++;
    } else if (i === 0) {
      // No post yet this week doesn't break the streak — it's still "alive" until the week ends.
      continue;
    } else {
      break;
    }
  }

  const atRiskNow = !weeksWithPosts.has(weeksAgoKey(0)) && currentWeeks > 0 && new Date().getUTCDay() >= 4;

  return { currentWeeks, atRisk: atRiskNow };
}
