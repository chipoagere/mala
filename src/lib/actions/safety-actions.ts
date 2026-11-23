"use server";

import { getDb } from "@/db";
import { withUserContext, type DbTx } from "@/db/rls";
import { blocks, follows, reports, users } from "@/db/schema";
import { and, eq, or } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";

export async function blockUser(targetUserId: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };
  if (session.user.id === targetUserId) return { error: "You can't block yourself." };
  const userId = session.user.id;

  await withUserContext(userId, async (tx) => {
    await tx.insert(blocks).values({ blockerId: userId, blockedId: targetUserId }).onConflictDoNothing();

    // Blocking severs any follow relationship in either direction.
    await tx
      .delete(follows)
      .where(
        or(
          and(eq(follows.followerId, userId), eq(follows.followingId, targetUserId)),
          and(eq(follows.followerId, targetUserId), eq(follows.followingId, userId)),
        ),
      );
  });

  revalidatePath("/settings/blocked");
  return { ok: true };
}

export async function unblockUser(targetUserId: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };

  await withUserContext(session.user.id, (tx) =>
    tx.delete(blocks).where(and(eq(blocks.blockerId, session.user.id!), eq(blocks.blockedId, targetUserId))),
  );

  revalidatePath("/settings/blocked");
  return { ok: true };
}

async function createReport(
  tx: DbTx,
  params: {
    reporterId: string;
    targetType: "user" | "post" | "comment";
    reportedUserId?: string;
    reportedPostId?: string;
    reportedCommentId?: string;
    reason: string;
  },
) {
  await tx.insert(reports).values(params);
}

export async function reportUser(targetUserId: string, reason: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };
  if (!reason.trim()) return { error: "Tell us what's wrong." };

  const target = await getDb().query.users.findFirst({ where: eq(users.id, targetUserId) });
  if (!target) return { error: "User not found." };

  await withUserContext(session.user.id, (tx) =>
    createReport(tx, {
      reporterId: session.user.id!,
      targetType: "user",
      reportedUserId: targetUserId,
      reason: reason.trim().slice(0, 500),
    }),
  );
  return { ok: true };
}

export async function reportPost(postId: string, reason: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };
  if (!reason.trim()) return { error: "Tell us what's wrong." };

  await withUserContext(session.user.id, (tx) =>
    createReport(tx, { reporterId: session.user.id!, targetType: "post", reportedPostId: postId, reason: reason.trim().slice(0, 500) }),
  );
  return { ok: true };
}

export async function reportComment(commentId: string, reason: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };
  if (!reason.trim()) return { error: "Tell us what's wrong." };

  await withUserContext(session.user.id, (tx) =>
    createReport(tx, {
      reporterId: session.user.id!,
      targetType: "comment",
      reportedCommentId: commentId,
      reason: reason.trim().slice(0, 500),
    }),
  );
  return { ok: true };
}
