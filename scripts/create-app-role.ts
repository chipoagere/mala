// Creates a restricted Postgres role for the app to connect as, so RLS
// policies actually apply. `neondb_owner` (the default connection role) has
// BYPASSRLS set — Neon's default admin role — which makes it skip every RLS
// policy regardless of ENABLE/FORCE ROW LEVEL SECURITY. A plain, non-bypass
// role is required for RLS to do anything at all.
//
// Run once: `npx dotenv -e .env.local -- tsx scripts/create-app-role.ts`
// Prints a DATABASE_URL to put in .env.local / Vercel env to switch the app
// over to this role. Safe to re-run (updates the password each time).
import { getDb } from "../src/db";
import { sql } from "drizzle-orm";
import { randomBytes } from "crypto";

const ROLE = "mala_app";

async function main() {
  const db = getDb();
  const password = randomBytes(24).toString("base64url");

  const exists = await db.execute(sql`select 1 from pg_roles where rolname = ${ROLE}`);
  const rows = exists.rows ?? exists;
  if (Array.isArray(rows) && rows.length > 0) {
    await db.execute(sql.raw(`alter role ${ROLE} with login password '${password}' nobypassrls nosuperuser`));
    console.log(`Updated existing role "${ROLE}"'s password.`);
  } else {
    await db.execute(sql.raw(`create role ${ROLE} with login password '${password}' nobypassrls nosuperuser`));
    console.log(`Created role "${ROLE}".`);
  }

  // Table owner (neondb_owner) must explicitly grant access — a new role
  // starts with zero privileges on existing objects.
  await db.execute(sql.raw(`grant usage on schema public to ${ROLE}`));
  await db.execute(sql.raw(`grant select, insert, update, delete on all tables in schema public to ${ROLE}`));
  await db.execute(sql.raw(`grant usage, select on all sequences in schema public to ${ROLE}`));
  // Any table created later (e.g. a future drizzle-kit push) automatically
  // grants this role the same access, so this only has to run once.
  await db.execute(
    sql.raw(`alter default privileges in schema public grant select, insert, update, delete on tables to ${ROLE}`),
  );
  console.log(`Granted ${ROLE} access to all current + future tables in public.`);

  const current = new URL(process.env.DATABASE_URL!);
  current.username = ROLE;
  current.password = password;
  console.log("\nNew DATABASE_URL (put this in .env.local and the Vercel project's env vars when ready):");
  console.log(current.toString());
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
