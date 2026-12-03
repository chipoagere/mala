"use server";

import { getDb } from "@/db";
import { withUserContext } from "@/db/rls";
import { posts, restaurants, postTags, users } from "@/db/schema";
import { eq, inArray } from "drizzle-orm";
import { put } from "@vercel/blob";
import { auth } from "@/lib/auth";
import { getOrCreateRestaurant } from "@/lib/queries";
import { notify } from "@/lib/actions/notification-actions";
import { extractMentionedUsernames } from "@/lib/mentions";
import { processUploadedImage, MAX_UPLOAD_BYTES } from "@/lib/image";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { trackEvent } from "@/lib/analytics";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

const MAX_PHOTOS_PER_POST = 6;

async function uploadPhotos(formData: FormData): Promise<string[]> {
  const files = formData
    .getAll("photos")
    .filter((f): f is File => f instanceof File && f.size > 0 && f.size <= MAX_UPLOAD_BYTES)
    .slice(0, MAX_PHOTOS_PER_POST);

  const uploads = await Promise.all(
    files.map(async (file) => {
      // Re-encoding strips EXIF (GPS, camera, timestamp) and caps dimensions —
      // see lib/image.ts for why this matters for "never shares your location".
      const processed = await processUploadedImage(await file.arrayBuffer());
      return put(`posts/${Date.now()}.jpg`, processed, {
        access: "public",
        addRandomSuffix: true,
        contentType: "image/jpeg",
      });
    }),
  );
  return uploads.map((u) => u.url);
}

export async function createPost(placeId: string, formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in to post." };
  const userId = session.user.id;

  const allowed = await checkRateLimit(`post:${userId}`, RATE_LIMITS.post.limit, RATE_LIMITS.post.windowSeconds);
  if (!allowed) return { error: "You're posting too fast — try again in a bit." };

  const caption = String(formData.get("caption") || "").trim().slice(0, 1000) || null;
  const dishName = String(formData.get("dishName") || "").trim().slice(0, 120) || null;
  const rating = Number(formData.get("rating"));

  if (Number.isNaN(rating) || rating < 1 || rating > 5) {
    return { error: "Pick a rating." };
  }

  const restaurant = await getOrCreateRestaurant(placeId);
  if (!restaurant) return { error: "Couldn't find that restaurant." };

  const photos = await uploadPhotos(formData);

  // "Post now" vs "post later": a delay (in minutes) the author chose so
  // the post doesn't show up anywhere until after they've actually left —
  // see visibilityFilter in lib/queries.ts.
  const delayMinutes = Math.max(0, Math.min(1440, Number(formData.get("delayMinutes")) || 0));
  const visibleAt = new Date(Date.now() + delayMinutes * 60_000);

  const taggedUsernames = formData
    .getAll("tags")
    .map((t) => String(t).trim().toLowerCase())
    .filter(Boolean);

  // RLS-scoped: posts/post_tags insert policies require app.user_id to
  // match the row's owner (see schema.ts), which only this pooled,
  // transaction-capable connection can set — getDb() can't hold a session.
  const { post, taggedUsers } = await withUserContext(userId, async (tx) => {
    const [post] = await tx
      .insert(posts)
      .values({ restaurantId: restaurant.id, userId, caption, dishName, rating, photos, visibleAt })
      .returning();

    let taggedUsers: (typeof users.$inferSelect)[] = [];
    if (taggedUsernames.length > 0) {
      taggedUsers = await tx.query.users.findMany({ where: inArray(users.username, taggedUsernames) });
      if (taggedUsers.length > 0) {
        await tx
          .insert(postTags)
          .values(taggedUsers.map((u) => ({ postId: post.id, taggedUserId: u.id })))
          .onConflictDoNothing();
      }
    }
    return { post, taggedUsers };
  });

  for (const u of taggedUsers) {
    if (u.id === userId) continue;
    await notify({ userId: u.id, type: "tag", actorId: userId, postId: post.id });
  }

  if (caption) {
    const mentionedUsernames = extractMentionedUsernames(caption);
    const alreadyNotified = new Set([userId, ...taggedUsers.map((u) => u.id)]);
    if (mentionedUsernames.length > 0) {
      const db = getDb();
      const mentionedUsers = await db.query.users.findMany({ where: inArray(users.username, mentionedUsernames) });
      for (const u of mentionedUsers) {
        if (alreadyNotified.has(u.id)) continue;
        alreadyNotified.add(u.id);
        await notify({ userId: u.id, type: "mention", actorId: userId, postId: post.id });
      }
    }
  }

  trackEvent("post_created", userId);

  revalidatePath(`/restaurant/${placeId}`);
  revalidatePath(`/u/${session.user.username}`);
  revalidatePath("/profile");
  revalidatePath("/feed");
  redirect(`/restaurant/${placeId}`);
}

export async function deletePost(postId: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };

  const db = getDb();
  const post = await db.query.posts.findFirst({ where: eq(posts.id, postId) });
  if (!post || post.userId !== session.user.id) return { error: "Post not found." };

  const restaurant = await db.query.restaurants.findFirst({ where: eq(restaurants.id, post.restaurantId) });

  await withUserContext(session.user.id, (tx) => tx.delete(posts).where(eq(posts.id, postId)));

  if (restaurant) revalidatePath(`/restaurant/${restaurant.placeId}`);
  revalidatePath(`/u/${session.user.username}`);
  revalidatePath("/profile");
  revalidatePath("/feed");
  return { ok: true };
}
