"use server";

import { getDb } from "@/db";
import { withUserContext } from "@/db/rls";
import { follows, users, blocks } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { notify } from "@/lib/actions/notification-actions";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";

export async function followUser(targetUserId: string, targetUsername: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };
  if (session.user.id === targetUserId) return { error: "You can't follow yourself." };

  const allowed = await checkRateLimit(`follow:${session.user.id}`, RATE_LIMITS.follow.limit, RATE_LIMITS.follow.windowSeconds);
  if (!allowed) return { error: "You're following too fast — try again in a bit." };

  const db = getDb();

  const blocked = await db.query.blocks.findFirst({
    where: and(eq(blocks.blockerId, targetUserId), eq(blocks.blockedId, session.user.id)),
  });
  if (blocked) return { error: "You can't follow this user." };

  const target = await db.query.users.findFirst({ where: eq(users.id, targetUserId) });
  if (!target) return { error: "User not found." };

  const status = target.isPrivate ? "pending" : "accepted";
  const [inserted] = await withUserContext(session.user.id, (tx) =>
    tx
      .insert(follows)
      .values({ followerId: session.user.id, followingId: targetUserId, status })
      .onConflictDoNothing()
      .returning(),
  );

  if (inserted) {
    await notify({
      userId: targetUserId,
      type: status === "pending" ? "follow_request" : "follow",
      actorId: session.user.id,
    });
  }

  revalidatePath(`/u/${targetUsername}`);
  revalidatePath("/feed");
  return { ok: true, pending: status === "pending" };
}

export async function unfollowUser(targetUserId: string, targetUsername: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };

  await withUserContext(session.user.id, (tx) =>
    tx.delete(follows).where(and(eq(follows.followerId, session.user.id!), eq(follows.followingId, targetUserId))),
  );

  revalidatePath(`/u/${targetUsername}`);
  revalidatePath("/feed");
  return { ok: true };
}

export async function acceptFollowRequest(followerId: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };

  await withUserContext(session.user.id, (tx) =>
    tx
      .update(follows)
      .set({ status: "accepted" })
      .where(and(eq(follows.followerId, followerId), eq(follows.followingId, session.user.id!))),
  );

  await notify({ userId: followerId, type: "follow", actorId: session.user.id });

  revalidatePath("/notifications");
  return { ok: true };
}

export async function declineFollowRequest(followerId: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };

  await withUserContext(session.user.id, (tx) =>
    tx.delete(follows).where(and(eq(follows.followerId, followerId), eq(follows.followingId, session.user.id!))),
  );

  revalidatePath("/notifications");
  return { ok: true };
}
