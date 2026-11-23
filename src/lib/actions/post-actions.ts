"use server";

import { getDb } from "@/db";
import { posts, restaurants, postTags, users } from "@/db/schema";
import { eq, inArray } from "drizzle-orm";
import { put } from "@vercel/blob";
import { auth } from "@/lib/auth";
import { getOrCreateRestaurant } from "@/lib/queries";
import { notify } from "@/lib/actions/notification-actions";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

async function uploadPhotos(formData: FormData): Promise<string[]> {
  const files = formData.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
  const uploads = await Promise.all(
    files.map((file) =>
      put(`posts/${Date.now()}-${file.name}`, file, { access: "public", addRandomSuffix: true }),
    ),
  );
  return uploads.map((u) => u.url);
}

export async function createPost(placeId: string, formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in to post." };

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

  const db = getDb();
  const [post] = await db
    .insert(posts)
    .values({
      restaurantId: restaurant.id,
      userId: session.user.id,
      caption,
      dishName,
      rating,
      photos,
      visibleAt,
    })
    .returning();

  const taggedUsernames = formData
    .getAll("tags")
    .map((t) => String(t).trim().toLowerCase())
    .filter(Boolean);
  if (taggedUsernames.length > 0) {
    const taggedUsers = await db.query.users.findMany({
      where: inArray(users.username, taggedUsernames),
    });
    if (taggedUsers.length > 0) {
      await db
        .insert(postTags)
        .values(taggedUsers.map((u) => ({ postId: post.id, taggedUserId: u.id })))
        .onConflictDoNothing();
      for (const u of taggedUsers) {
        if (u.id === session.user.id) continue;
        await notify({ userId: u.id, type: "tag", actorId: session.user.id, postId: post.id });
      }
    }
  }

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

  await db.delete(posts).where(eq(posts.id, postId));

  if (restaurant) revalidatePath(`/restaurant/${restaurant.placeId}`);
  revalidatePath(`/u/${session.user.username}`);
  revalidatePath("/profile");
  revalidatePath("/feed");
  return { ok: true };
}
