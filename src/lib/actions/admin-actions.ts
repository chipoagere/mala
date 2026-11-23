"use server";

import { getDb } from "@/db";
import { reports, posts, comments, users, placeSuggestions } from "@/db/schema";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.id) return null;
  const db = getDb();
  const user = await db.query.users.findFirst({ where: eq(users.id, session.user.id) });
  return user?.isAdmin ? session.user.id : null;
}

export async function resolveReport(reportId: string, action: "dismiss" | "remove") {
  const adminId = await requireAdmin();
  if (!adminId) return { error: "Not authorized." };

  const db = getDb();
  const report = await db.query.reports.findFirst({ where: eq(reports.id, reportId) });
  if (!report) return { error: "Report not found." };

  if (action === "remove") {
    if (report.reportedPostId) await db.delete(posts).where(eq(posts.id, report.reportedPostId));
    if (report.reportedCommentId) await db.delete(comments).where(eq(comments.id, report.reportedCommentId));
  }

  await db
    .update(reports)
    .set({ status: action === "remove" ? "resolved" : "dismissed", resolvedBy: adminId, resolvedAt: new Date() })
    .where(eq(reports.id, reportId));

  revalidatePath("/admin/reports");
  return { ok: true };
}

export async function resolvePlaceSuggestion(suggestionId: string) {
  const adminId = await requireAdmin();
  if (!adminId) return { error: "Not authorized." };

  const db = getDb();
  await db.update(placeSuggestions).set({ status: "reviewed" }).where(eq(placeSuggestions.id, suggestionId));

  revalidatePath("/admin/reports");
  return { ok: true };
}
