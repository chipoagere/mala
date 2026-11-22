"use server";

import { getDb } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";

export async function updateProfile(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };

  const name = String(formData.get("name") || "").trim().slice(0, 60);
  const bio = String(formData.get("bio") || "").trim().slice(0, 280);

  if (!name) return { error: "Name can't be empty." };

  const db = getDb();
  await db.update(users).set({ name, bio: bio || null }).where(eq(users.id, session.user.id));

  revalidatePath("/profile");
  revalidatePath(`/u/${session.user.username}`);
  return { ok: true };
}
