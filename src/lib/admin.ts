import "server-only";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";

// Returns the signed-in admin's id, or null if not signed in / not an admin.
// Pages should `notFound()` (not redirect) on null, so non-admins can't even
// tell the route exists.
export async function requireAdminSession() {
  const session = await auth();
  if (!session?.user?.id) return null;
  const db = getDb();
  const user = await db.query.users.findFirst({ where: eq(users.id, session.user.id) });
  return user?.isAdmin ? session.user.id : null;
}
