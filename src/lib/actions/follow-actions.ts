"use server";

import { getDb } from "@/db";
import { follows } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { notify } from "@/lib/actions/notification-actions";

export async function followUser(targetUserId: string, targetUsername: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };
  if (session.user.id === targetUserId) return { error: "You can't follow yourself." };

  const db = getDb();
  const [inserted] = await db
    .insert(follows)
    .values({ followerId: session.user.id, followingId: targetUserId })
    .onConflictDoNothing()
    .returning();

  if (inserted) {
    await notify({ userId: targetUserId, type: "follow", actorId: session.user.id });
  }

  revalidatePath(`/u/${targetUsername}`);
  revalidatePath("/feed");
  return { ok: true };
}

export async function unfollowUser(targetUserId: string, targetUsername: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };

  const db = getDb();
  await db
    .delete(follows)
    .where(and(eq(follows.followerId, session.user.id), eq(follows.followingId, targetUserId)));

  revalidatePath(`/u/${targetUsername}`);
  revalidatePath("/feed");
  return { ok: true };
}
