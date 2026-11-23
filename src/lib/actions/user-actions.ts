"use server";

import { getDb } from "@/db";
import { withUserContext } from "@/db/rls";
import { users } from "@/db/schema";
import { and, eq, ne } from "drizzle-orm";
import { put } from "@vercel/blob";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { processUploadedImage, MAX_UPLOAD_BYTES } from "@/lib/image";

const USERNAME_RE = /^[a-z0-9_.-]{3,24}$/;

export async function updateProfile(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };

  const name = String(formData.get("name") || "").trim().slice(0, 60);
  const bio = String(formData.get("bio") || "").trim().slice(0, 280);
  const username = String(formData.get("username") || "")
    .trim()
    .toLowerCase();
  const avatar = formData.get("avatar");

  if (!name) return { error: "Name can't be empty." };
  if (!USERNAME_RE.test(username)) {
    return { error: "Username must be 3-24 characters: lowercase letters, numbers, underscores, dots, or hyphens." };
  }

  const db = getDb();

  const taken = await db.query.users.findFirst({
    where: and(eq(users.username, username), ne(users.id, session.user.id)),
  });
  if (taken) return { error: "That username is already taken." };

  let image: string | undefined;
  if (avatar instanceof File && avatar.size > 0) {
    if (avatar.size > MAX_UPLOAD_BYTES) return { error: "Profile picture is too large." };
    const processed = await processUploadedImage(await avatar.arrayBuffer());
    const uploaded = await put(`avatars/${session.user.id}-${Date.now()}.jpg`, processed, {
      access: "public",
      addRandomSuffix: true,
      contentType: "image/jpeg",
    });
    image = uploaded.url;
  }

  await withUserContext(session.user.id, (tx) =>
    tx
      .update(users)
      .set({ name, bio: bio || null, username, ...(image ? { image } : {}) })
      .where(eq(users.id, session.user.id!)),
  );

  revalidatePath("/profile");
  revalidatePath(`/u/${session.user.username}`);
  if (username !== session.user.username) revalidatePath(`/u/${username}`);
  return { ok: true };
}

export async function setPrivateAccount(isPrivate: boolean) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };

  await withUserContext(session.user.id, (tx) => tx.update(users).set({ isPrivate }).where(eq(users.id, session.user.id!)));

  // Going private doesn't retroactively hide you from people who already
  // follow you — it only changes how *new* follow requests are handled.
  revalidatePath(`/u/${session.user.username}`);
  return { ok: true };
}

export async function deleteAccount() {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };

  // Every other table's user-owned rows cascade-delete via their FK
  // (posts, likes, comments, saves, tags, follows, notifications, blocks,
  // reports) once the user row itself is gone.
  await withUserContext(session.user.id, (tx) => tx.delete(users).where(eq(users.id, session.user.id!)));

  return { ok: true };
}

export async function completeOnboarding() {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };

  await withUserContext(session.user.id, (tx) =>
    tx.update(users).set({ onboardingCompletedAt: new Date() }).where(eq(users.id, session.user.id!)),
  );

  return { ok: true };
}
