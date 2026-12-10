import "server-only";
import { getDb } from "@/db";
import { sql } from "drizzle-orm";

// Fixed-window counter backed by Postgres (no Redis needed at this scale).
// Each call atomically increments `key`'s counter, resetting it first if the
// window has elapsed — the CASE expressions run inside one upsert so
// concurrent requests for the same key can't race each other.
async function increment(key: string, windowSeconds: number): Promise<number> {
  const db = getDb();
  const result = await db.execute(sql`
    insert into rate_limits (key, count, window_start)
    values (${key}, 1, now())
    on conflict (key) do update set
      count = case
        when rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
        then 1
        else rate_limits.count + 1
      end,
      window_start = case
        when rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
        then now()
        else rate_limits.window_start
      end
    returning count
  `);
  const rows = (result.rows ?? result) as { count: number }[];
  return Number(rows[0]?.count ?? 1);
}

// Returns true if under the limit (and counts this call), false if the
// caller should be rejected. `key` should already identify the user/IP and
// the action, e.g. `post:${userId}` or `signup:${ip}`.
export async function checkRateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const count = await increment(key, windowSeconds);
  return count <= limit;
}

export const RATE_LIMITS = {
  post: { limit: 10, windowSeconds: 60 * 60 }, // 10 posts/hour
  minute: { limit: 10, windowSeconds: 60 * 60 }, // 10 Mala Minutes/hour
  comment: { limit: 30, windowSeconds: 60 * 60 }, // 30 comments/hour
  follow: { limit: 60, windowSeconds: 60 * 60 }, // 60 follows/hour
  message: { limit: 120, windowSeconds: 60 * 60 }, // 120 DMs/hour
  restaurantClaim: { limit: 5, windowSeconds: 60 * 60 }, // 5 claims/hour per account
  signup: { limit: 5, windowSeconds: 60 * 60 }, // 5 sign-ups/hour per IP
  signin: { limit: 10, windowSeconds: 15 * 60 }, // 10 attempts/15min per IP+email, slows brute force
  passwordResetRequest: { limit: 5, windowSeconds: 60 * 60 }, // 5 reset emails/hour per IP+email
} as const;
