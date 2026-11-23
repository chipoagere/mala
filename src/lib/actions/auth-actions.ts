"use server";

import bcrypt from "bcryptjs";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { signIn as authSignIn } from "@/lib/auth";
import { AuthError } from "next-auth";

function slugify(name: string) {
  return (
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 24) || "mala-eater"
  );
}

async function uniqueUsername(db: ReturnType<typeof getDb>, base: string) {
  let candidate = base;
  for (let i = 0; i < 20; i++) {
    const existing = await db.query.users.findFirst({ where: eq(users.username, candidate) });
    if (!existing) return candidate;
    candidate = `${base}-${Math.random().toString(36).slice(2, 6)}`;
  }
  return `${base}-${Date.now()}`;
}

export async function signUp(formData: FormData) {
  const name = String(formData.get("name") || "").trim();
  const email = String(formData.get("email") || "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") || "");
  const ageConfirmed = formData.get("ageConfirmed") === "on";
  const callbackUrl = String(formData.get("callbackUrl") || "/onboarding");

  if (!name || !email || password.length < 6) {
    return { error: "Please fill in your name, email, and a password of at least 6 characters." };
  }
  if (!ageConfirmed) {
    return { error: "You must confirm you're 16 or older to sign up." };
  }

  const db = getDb();
  const existing = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (existing) return { error: "An account with that email already exists." };

  const passwordHash = await bcrypt.hash(password, 10);
  const username = await uniqueUsername(db, slugify(name));

  await db.insert(users).values({ name, email, passwordHash, username, ageConfirmed: true });

  await authSignIn("credentials", { email, password, redirectTo: callbackUrl });
}

export async function signIn(formData: FormData) {
  const email = String(formData.get("email") || "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") || "");
  const callbackUrl = String(formData.get("callbackUrl") || "/map");

  try {
    await authSignIn("credentials", { email, password, redirectTo: callbackUrl });
  } catch (err) {
    if (err instanceof AuthError) {
      return { error: "Incorrect email or password." };
    }
    throw err;
  }
}
