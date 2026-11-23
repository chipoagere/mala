"use server";

import { withUserContext } from "@/db/rls";
import { notifications } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import type { NotificationType } from "@/db/schema";

// Fires a notification for `userId`, skipping the no-op case of someone
// triggering an action on their own content (liking/commenting/tagging
// yourself shouldn't notify you). Runs with the actor's RLS context — the
// table's insert policy requires actorId to match it (or be null, for
// system-generated ones like streak-risk).
export async function notify(params: {
  userId: string;
  type: NotificationType;
  actorId?: string | null;
  postId?: string | null;
  commentId?: string | null;
}) {
  if (params.actorId && params.actorId === params.userId) return;
  await withUserContext(params.actorId ?? null, (tx) =>
    tx.insert(notifications).values({
      userId: params.userId,
      type: params.type,
      actorId: params.actorId ?? null,
      postId: params.postId ?? null,
      commentId: params.commentId ?? null,
    }),
  );
}

export async function markNotificationsRead() {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };

  await withUserContext(session.user.id, (tx) =>
    tx
      .update(notifications)
      .set({ read: true })
      .where(and(eq(notifications.userId, session.user.id!), eq(notifications.read, false))),
  );

  revalidatePath("/notifications");
  return { ok: true };
}
