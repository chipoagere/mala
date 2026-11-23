"use server";

import { getDb } from "@/db";
import { withUserContext } from "@/db/rls";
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

  await withUserContext(adminId, async (tx) => {
    const report = await tx.query.reports.findFirst({ where: eq(reports.id, reportId) });
    if (!report) return;

    if (action === "remove") {
      if (report.reportedPostId) await tx.delete(posts).where(eq(posts.id, report.reportedPostId));
      if (report.reportedCommentId) await tx.delete(comments).where(eq(comments.id, report.reportedCommentId));
    }

    await tx
      .update(reports)
      .set({ status: action === "remove" ? "resolved" : "dismissed", resolvedBy: adminId, resolvedAt: new Date() })
      .where(eq(reports.id, reportId));
  });

  revalidatePath("/admin/reports");
  return { ok: true };
}

export async function resolvePlaceSuggestion(suggestionId: string) {
  const adminId = await requireAdmin();
  if (!adminId) return { error: "Not authorized." };

  await withUserContext(adminId, (tx) =>
    tx.update(placeSuggestions).set({ status: "reviewed" }).where(eq(placeSuggestions.id, suggestionId)),
  );

  revalidatePath("/admin/reports");
  return { ok: true };
}
