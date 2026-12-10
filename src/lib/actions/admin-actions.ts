"use server";

import { getDb } from "@/db";
import { withUserContext } from "@/db/rls";
import { reports, posts, comments, placeSuggestions, notifications } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireAdminSession } from "@/lib/admin";
import { getAllUserContactsForAdmin } from "@/lib/queries";
import { sendBroadcastEmails } from "@/lib/mail";
import { revalidatePath } from "next/cache";

export async function resolveReport(reportId: string, action: "dismiss" | "remove") {
  const adminId = await requireAdminSession();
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
  const adminId = await requireAdminSession();
  if (!adminId) return { error: "Not authorized." };

  await withUserContext(adminId, (tx) =>
    tx.update(placeSuggestions).set({ status: "reviewed" }).where(eq(placeSuggestions.id, suggestionId)),
  );

  revalidatePath("/admin/reports");
  return { ok: true };
}

// Messages every account at once: an in-app notification for each (shows up
// on /notifications) and a separate email to each address (never one email
// with everyone in "to" — see sendBroadcastEmails). The admin page this
// backs makes the sender confirm the recipient count before calling this,
// since there's no undo for mail that's already gone out.
export async function sendBroadcast(formData: FormData) {
  const adminId = await requireAdminSession();
  if (!adminId) return { error: "Not authorized." };

  const title = String(formData.get("title") || "").trim().slice(0, 200);
  const body = String(formData.get("body") || "").trim().slice(0, 2000);
  if (!title || !body) return { error: "Enter both a title and a message." };

  const contacts = await getAllUserContactsForAdmin();
  if (contacts.length === 0) return { error: "No accounts to notify." };

  const db = getDb();
  // actorId left null (a system/admin announcement, not "caused by" a
  // specific user in the social-graph sense) — matches notifications'
  // RLS insert policy and the streak-risk cron's existing pattern.
  await db.insert(notifications).values(contacts.map((u) => ({ userId: u.id, type: "broadcast" as const, title, body })));

  const { sent, failed } = await sendBroadcastEmails(
    contacts.map((u) => u.email),
    title,
    body,
  );

  return { ok: true, notified: contacts.length, emailed: sent, emailFailed: failed };
}
