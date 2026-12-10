"use server";

import bcrypt from "bcryptjs";
import { getDb } from "@/db";
import { withUserContext } from "@/db/rls";
import { users, passwordResetTokens } from "@/db/schema";
import { eq, and, gt, isNull } from "drizzle-orm";
import { signIn as authSignIn } from "@/lib/auth";
import { AuthError } from "next-auth";
import { headers } from "next/headers";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { trackEvent } from "@/lib/analytics";
import { sendPasswordResetEmail } from "@/lib/mail";

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour

function generateToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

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

async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "unknown";
}

// Vercel sets x-forwarded-host/proto per-request (local dev, previews, and
// production custom domains all differ) — reading it back out is simpler
// and more correct than hardcoding a site URL env var.
async function clientOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host");
  const proto = h.get("x-forwarded-proto") || (host?.includes("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function signUp(formData: FormData) {
  const name = String(formData.get("name") || "").trim();
  const email = String(formData.get("email") || "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") || "");
  const ageConfirmed = formData.get("ageConfirmed") === "on";
  const callbackUrl = String(formData.get("callbackUrl") || "/onboarding");

  const ip = await clientIp();
  const allowed = await checkRateLimit(`signup:${ip}`, RATE_LIMITS.signup.limit, RATE_LIMITS.signup.windowSeconds);
  if (!allowed) return { error: "Too many sign-ups from this connection — try again later." };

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
  const isVerifiedFounder = email.endsWith("@africau.edu");

  const [created] = await db
    .insert(users)
    .values({ name, email, passwordHash, username, ageConfirmed: true, isVerifiedFounder })
    .returning();
  trackEvent("signup", created.id);

  await authSignIn("credentials", { email, password, redirectTo: callbackUrl });
}

export async function signIn(formData: FormData) {
  const email = String(formData.get("email") || "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") || "");
  const callbackUrl = String(formData.get("callbackUrl") || "/map");

  const ip = await clientIp();
  const allowed = await checkRateLimit(`signin:${ip}:${email}`, RATE_LIMITS.signin.limit, RATE_LIMITS.signin.windowSeconds);
  if (!allowed) return { error: "Too many attempts — wait a few minutes and try again." };

  try {
    await authSignIn("credentials", { email, password, redirectTo: callbackUrl });
  } catch (err) {
    if (err instanceof AuthError) {
      return { error: "Incorrect email or password." };
    }
    throw err;
  }
}

// Always returns the same success message whether or not the email matches
// an account — telling a caller "no account with that email" would let
// anyone enumerate registered emails one guess at a time.
const RESET_REQUESTED_MESSAGE = "If an account uses that email, we've sent a link to reset the password.";

export async function requestPasswordReset(formData: FormData) {
  const email = String(formData.get("email") || "")
    .trim()
    .toLowerCase();
  if (!email) return { error: "Enter your email." };

  const ip = await clientIp();
  const allowed = await checkRateLimit(
    `password-reset:${ip}:${email}`,
    RATE_LIMITS.passwordResetRequest.limit,
    RATE_LIMITS.passwordResetRequest.windowSeconds,
  );
  if (!allowed) return { error: "Too many attempts — wait a bit and try again." };

  const db = getDb();
  const user = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (user) {
    const token = generateToken();
    await db.insert(passwordResetTokens).values({
      token,
      userId: user.id,
      expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
    });
    const origin = await clientOrigin();
    sendPasswordResetEmail(email, `${origin}/reset-password?token=${token}`);
  }

  return { success: RESET_REQUESTED_MESSAGE };
}

export async function resetPassword(formData: FormData) {
  const token = String(formData.get("token") || "");
  const password = String(formData.get("password") || "");
  if (!token) return { error: "That reset link is invalid. Request a new one." };
  if (password.length < 6) return { error: "Password must be at least 6 characters." };

  const db = getDb();
  const record = await db.query.passwordResetTokens.findFirst({
    where: and(eq(passwordResetTokens.token, token), isNull(passwordResetTokens.usedAt), gt(passwordResetTokens.expiresAt, new Date())),
  });
  if (!record) return { error: "That reset link is invalid or has expired. Request a new one." };

  const passwordHash = await bcrypt.hash(password, 10);
  // getDb() (neon-http) can't hold a transaction; the users update also
  // needs app.user_id set for RLS's users_update_own policy — see
  // withUserContext in db/rls.ts.
  await withUserContext(record.userId, async (tx) => {
    await tx.update(users).set({ passwordHash }).where(eq(users.id, record.userId));
    await tx.update(passwordResetTokens).set({ usedAt: new Date() }).where(eq(passwordResetTokens.token, token));
  });

  return { success: true };
}
