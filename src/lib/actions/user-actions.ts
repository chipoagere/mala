"use server";

import { getDb } from "@/db";
import { users } from "@/db/schema";
import { and, eq, ne } from "drizzle-orm";
import { put } from "@vercel/blob";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";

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
    if (avatar.size > 5 * 1024 * 1024) return { error: "Profile picture must be under 5MB." };
    const uploaded = await put(`avatars/${session.user.id}-${Date.now()}`, avatar, {
      access: "public",
      addRandomSuffix: true,
    });
    image = uploaded.url;
  }

  await db
    .update(users)
    .set({ name, bio: bio || null, username, ...(image ? { image } : {}) })
    .where(eq(users.id, session.user.id));

  revalidatePath("/profile");
  revalidatePath(`/u/${session.user.username}`);
  if (username !== session.user.username) revalidatePath(`/u/${username}`);
  return { ok: true };
}

export async function completeOnboarding() {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };

  const db = getDb();
  await db
    .update(users)
    .set({ onboardingCompletedAt: new Date() })
    .where(eq(users.id, session.user.id));

  return { ok: true };
}
