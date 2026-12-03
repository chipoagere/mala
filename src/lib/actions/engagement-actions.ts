"use server";

import { getDb } from "@/db";
import { withUserContext } from "@/db/rls";
import { likes, comments, saves, posts, users } from "@/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { notify } from "@/lib/actions/notification-actions";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { extractMentionedUsernames } from "@/lib/mentions";

export async function likePost(postId: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };

  const db = getDb();
  const post = await db.query.posts.findFirst({ where: eq(posts.id, postId), with: { restaurant: true } });
  if (!post) return { error: "Post not found." };

  const [inserted] = await withUserContext(session.user.id, (tx) =>
    tx.insert(likes).values({ postId, userId: session.user.id }).onConflictDoNothing().returning(),
  );

  if (inserted) {
    await notify({ userId: post.userId, type: "like", actorId: session.user.id, postId });
  }

  revalidatePath(`/restaurant/${post.restaurant.placeId}`);
  revalidatePath("/feed");
  return { ok: true };
}

export async function unlikePost(postId: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };

  await withUserContext(session.user.id, (tx) =>
    tx.delete(likes).where(and(eq(likes.postId, postId), eq(likes.userId, session.user.id!))),
  );
  revalidatePath("/feed");
  return { ok: true };
}

export async function addComment(postId: string, formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };

  const body = String(formData.get("body") || "").trim().slice(0, 500);
  if (!body) return { error: "Say something first." };

  const allowed = await checkRateLimit(`comment:${session.user.id}`, RATE_LIMITS.comment.limit, RATE_LIMITS.comment.windowSeconds);
  if (!allowed) return { error: "You're commenting too fast — try again in a bit." };

  const db = getDb();
  const post = await db.query.posts.findFirst({ where: eq(posts.id, postId), with: { restaurant: true } });
  if (!post) return { error: "Post not found." };

  const [comment] = await withUserContext(session.user.id, (tx) =>
    tx.insert(comments).values({ postId, userId: session.user.id, body }).returning(),
  );

  await notify({ userId: post.userId, type: "comment", actorId: session.user.id, postId, commentId: comment.id });

  const mentionedUsernames = extractMentionedUsernames(body);
  if (mentionedUsernames.length > 0) {
    const mentionedUsers = await db.query.users.findMany({ where: inArray(users.username, mentionedUsernames) });
    const alreadyNotified = new Set([session.user.id, post.userId]);
    for (const u of mentionedUsers) {
      if (alreadyNotified.has(u.id)) continue;
      alreadyNotified.add(u.id);
      await notify({ userId: u.id, type: "mention", actorId: session.user.id, postId, commentId: comment.id });
    }
  }

  revalidatePath(`/restaurant/${post.restaurant.placeId}`);
  return { ok: true };
}

export async function fetchComments(postId: string) {
  const db = getDb();
  const rows = await db.query.comments.findMany({
    where: eq(comments.postId, postId),
    orderBy: (c, { asc }) => asc(c.createdAt),
    with: { user: true },
  });
  return rows.map((c) => ({
    id: c.id,
    body: c.body,
    createdAt: c.createdAt.toISOString(),
    user: { name: c.user.name, username: c.user.username, image: c.user.image },
  }));
}

export async function deleteComment(commentId: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };

  const db = getDb();
  const comment = await db.query.comments.findFirst({ where: eq(comments.id, commentId) });
  if (!comment || comment.userId !== session.user.id) return { error: "Comment not found." };

  await withUserContext(session.user.id, (tx) => tx.delete(comments).where(eq(comments.id, commentId)));
  return { ok: true };
}

export async function toggleSaveRestaurant(restaurantId: string, restaurantPlaceId: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };
  const userId = session.user.id;

  const saved = await withUserContext(userId, async (tx) => {
    const existing = await tx.query.saves.findFirst({
      where: and(eq(saves.userId, userId), eq(saves.restaurantId, restaurantId)),
    });
    if (existing) {
      await tx.delete(saves).where(eq(saves.id, existing.id));
      return false;
    }
    await tx.insert(saves).values({ userId, restaurantId }).onConflictDoNothing();
    return true;
  });

  revalidatePath(`/restaurant/${restaurantPlaceId}`);
  revalidatePath("/profile");
  return { ok: true, saved };
}
