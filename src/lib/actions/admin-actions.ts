"use server";

import { getDb } from "@/db";
import { withUserContext } from "@/db/rls";
import { reports, posts, comments, placeSuggestions, notifications, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireAdminSession } from "@/lib/admin";
import { getAllUserContactsForAdmin } from "@/lib/queries";
import { sendBroadcastEmails } from "@/lib/mail";
import { revalidatePath } from "next/cache";

// Grants or revokes admin rights on another account. Can't target yourself
// (no accidentally locking yourself out, and no self-granting — every admin
// here was made one by a different already-trusted admin).
export async function setUserAdmin(targetUserId: string, makeAdmin: boolean) {
  const adminId = await requireAdminSession();
  if (!adminId) return { error: "Not authorized." };
  if (targetUserId === adminId) return { error: "You can't change your own admin status." };

  await withUserContext(adminId, (tx) => tx.update(users).set({ isAdmin: makeAdmin }).where(eq(users.id, targetUserId)));

  revalidatePath("/admin/users");
  return { ok: true };
}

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

function parseBroadcastInput(formData: FormData) {
  const title = String(formData.get("title") || "").trim().slice(0, 200);
  const body = String(formData.get("body") || "").trim().slice(0, 2000);
  if (!title || !body) return { error: "Enter both a title and a message." } as const;
  return { title, body } as const;
}

// In-app only — a notification for every account (shows up on
// /notifications). Split out from the email send below so either can be
// run independently: re-running this after already emailing (or vice versa)
// shouldn't require re-sending the other side too. The admin page this
// backs makes the sender confirm the recipient count before calling this,
// since there's no undo for a notification that's already landed.
export async function sendInAppBroadcast(formData: FormData) {
  const adminId = await requireAdminSession();
  if (!adminId) return { error: "Not authorized." };

  const parsed = parseBroadcastInput(formData);
  if ("error" in parsed) return parsed;

  const contacts = await getAllUserContactsForAdmin();
  if (contacts.length === 0) return { error: "No accounts to notify." };

  const db = getDb();
  // actorId left null (a system/admin announcement, not "caused by" a
  // specific user in the social-graph sense) — matches notifications'
  // RLS insert policy and the streak-risk cron's existing pattern.
  await db
    .insert(notifications)
    .values(contacts.map((u) => ({ userId: u.id, type: "broadcast" as const, title: parsed.title, body: parsed.body })));

  return { ok: true, notified: contacts.length };
}

// Email only — one distinct email per account (see sendBroadcastEmails).
// Kept separate from the in-app send above so a delivery failure (or a
// deliberate resend, e.g. after cleaning up bad addresses) only touches
// email, not everyone's notification feed a second time.
export async function sendEmailBroadcast(formData: FormData) {
  const adminId = await requireAdminSession();
  if (!adminId) return { error: "Not authorized." };

  const parsed = parseBroadcastInput(formData);
  if ("error" in parsed) return parsed;

  const contacts = await getAllUserContactsForAdmin();
  if (contacts.length === 0) return { error: "No accounts to email." };

  const { sent, failed } = await sendBroadcastEmails(
    contacts.map((u) => u.email),
    parsed.title,
    parsed.body,
  );

  return { ok: true, emailed: sent, emailFailed: failed };
}
