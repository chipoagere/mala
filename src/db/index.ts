import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

// APP_DATABASE_URL (a restricted, non-BYPASSRLS Postgres role — see
// scripts/create-app-role.ts) is what the running app should connect as, so
// row-level security policies actually apply. DATABASE_URL (the table-
// owning role) stays reserved for migrations (`npm run db:push`), which
// need owner-level DDL privileges a restricted role doesn't have. Falls
// back to DATABASE_URL if APP_DATABASE_URL isn't set yet, so this is a
// no-op change until that env var is added.
function createDb() {
  const sql = neon(process.env.APP_DATABASE_URL || process.env.DATABASE_URL!);
  return drizzle(sql, { schema });
}

let _db: ReturnType<typeof createDb> | null = null;

export function getDb() {
  if (!_db) _db = createDb();
  return _db;
}
