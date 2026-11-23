import "server-only";
import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import { sql } from "drizzle-orm";
import ws from "ws";
import * as schema from "./schema";

// The plain getDb() client (db/index.ts) uses neon-http, which is a fast
// one-shot-per-query HTTP client but can't hold a session/transaction — so
// it can't carry "who's making this request" across statements. Row-level
// security policies (pushed from schema.ts's .enableRLS()/pgPolicy() calls)
// check a per-transaction setting, `app.user_id`, via current_setting() —
// which only a pooled, transaction-capable connection (this file) can set.
// Every write that should be scoped to "the signed-in user can only touch
// their own rows" goes through withUserContext below instead of getDb().
neonConfig.webSocketConstructor = ws;

let _pool: Pool | null = null;
function getPool() {
  if (!_pool) _pool = new Pool({ connectionString: process.env.APP_DATABASE_URL || process.env.DATABASE_URL! });
  return _pool;
}

export type DbTx = Parameters<Parameters<ReturnType<typeof drizzle<typeof schema>>["transaction"]>[0]>[0];

// Runs `fn` inside a transaction with `app.user_id` set to `userId` for the
// duration — RLS policies read it via current_setting('app.user_id', true).
// Pass null for actions with no signed-in user yet (e.g. sign-up, where the
// row being created doesn't exist yet to scope a policy to).
export async function withUserContext<T>(userId: string | null, fn: (tx: DbTx) => Promise<T>): Promise<T> {
  const db = drizzle(getPool(), { schema });
  return db.transaction(async (tx) => {
    if (userId) {
      await tx.execute(sql`select set_config('app.user_id', ${userId}, true)`);
    }
    return fn(tx);
  });
}
