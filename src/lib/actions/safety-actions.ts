"use server";

import { getDb } from "@/db";
import { blocks, follows, reports, users } from "@/db/schema";
import { and, eq, or } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";

export async function blockUser(targetUserId: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };
  if (session.user.id === targetUserId) return { error: "You can't block yourself." };

  const db = getDb();
  await db.insert(blocks).values({ blockerId: session.user.id, blockedId: targetUserId }).onConflictDoNothing();

  // Blocking severs any follow relationship in either direction.
  await db
    .delete(follows)
    .where(
      or(
        and(eq(follows.followerId, session.user.id), eq(follows.followingId, targetUserId)),
        and(eq(follows.followerId, targetUserId), eq(follows.followingId, session.user.id)),
      ),
    );

  revalidatePath("/settings/blocked");
  return { ok: true };
}

export async function unblockUser(targetUserId: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };

  const db = getDb();
  await db.delete(blocks).where(and(eq(blocks.blockerId, session.user.id), eq(blocks.blockedId, targetUserId)));

  revalidatePath("/settings/blocked");
  return { ok: true };
}

async function createReport(params: {
  reporterId: string;
  targetType: "user" | "post" | "comment";
  reportedUserId?: string;
  reportedPostId?: string;
  reportedCommentId?: string;
  reason: string;
}) {
  const db = getDb();
  await db.insert(reports).values(params);
}

export async function reportUser(targetUserId: string, reason: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };
  if (!reason.trim()) return { error: "Tell us what's wrong." };

  const target = await getDb().query.users.findFirst({ where: eq(users.id, targetUserId) });
  if (!target) return { error: "User not found." };

  await createReport({ reporterId: session.user.id, targetType: "user", reportedUserId: targetUserId, reason: reason.trim().slice(0, 500) });
  return { ok: true };
}

export async function reportPost(postId: string, reason: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };
  if (!reason.trim()) return { error: "Tell us what's wrong." };

  await createReport({ reporterId: session.user.id, targetType: "post", reportedPostId: postId, reason: reason.trim().slice(0, 500) });
  return { ok: true };
}

export async function reportComment(commentId: string, reason: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };
  if (!reason.trim()) return { error: "Tell us what's wrong." };

  await createReport({
    reporterId: session.user.id,
    targetType: "comment",
    reportedCommentId: commentId,
    reason: reason.trim().slice(0, 500),
  });
  return { ok: true };
}
