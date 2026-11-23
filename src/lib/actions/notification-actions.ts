"use server";

import { getDb } from "@/db";
import { notifications } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import type { NotificationType } from "@/db/schema";

// Fires a notification for `userId`, skipping the no-op case of someone
// triggering an action on their own content (liking/commenting/tagging
// yourself shouldn't notify you).
export async function notify(params: {
  userId: string;
  type: NotificationType;
  actorId?: string | null;
  postId?: string | null;
  commentId?: string | null;
}) {
  if (params.actorId && params.actorId === params.userId) return;
  const db = getDb();
  await db.insert(notifications).values({
    userId: params.userId,
    type: params.type,
    actorId: params.actorId ?? null,
    postId: params.postId ?? null,
    commentId: params.commentId ?? null,
  });
}

export async function markNotificationsRead() {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };

  const db = getDb();
  await db
    .update(notifications)
    .set({ read: true })
    .where(and(eq(notifications.userId, session.user.id), eq(notifications.read, false)));

  revalidatePath("/notifications");
  return { ok: true };
}
