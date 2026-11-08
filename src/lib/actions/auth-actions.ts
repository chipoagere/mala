"use server";

import { getDb } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { createSession, destroySession, getSession } from "@/lib/session";
import { getListingByWhatsapp } from "@/lib/queries";
import { redirect } from "next/navigation";

const STAFF_PASSCODE = process.env.STAFF_PASSCODE || "mala-staff";

export async function signUp(formData: FormData) {
  const name = String(formData.get("name") || "").trim();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");

  if (!name || !email || password.length < 6) {
    return { error: "Please fill in your name, email, and a password of at least 6 characters." };
  }

  const db = getDb();
  const existing = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (existing) return { error: "An account with that email already exists." };

  const passwordHash = await bcrypt.hash(password, 10);
  const [user] = await db
    .insert(users)
    .values({ name, email, passwordHash, role: "traveller", isGuest: false })
    .returning();

  await createSession({ userId: user.id, name: user.name, role: user.role, isGuest: false });
  redirect("/mood");
}

export async function signIn(formData: FormData) {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");

  const db = getDb();
  const user = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (!user || !user.passwordHash) return { error: "No account found with that email." };

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) return { error: "Incorrect password." };

  await createSession({ userId: user.id, name: user.name, role: user.role, isGuest: false });
  redirect("/mood");
}

export async function continueAsGuest() {
  const db = getDb();
  const [user] = await db
    .insert(users)
    .values({ name: "Guest", role: "traveller", isGuest: true })
    .returning();

  await createSession({ userId: user.id, name: user.name, role: user.role, isGuest: true });
  redirect("/mood");
}

export async function signOutAction() {
  await destroySession();
  redirect("/");
}

export async function staffSignIn(formData: FormData) {
  const passcode = String(formData.get("passcode") || "");
  if (passcode !== STAFF_PASSCODE) {
    return { error: "Wrong passcode." };
  }

  const session = await getSession();
  const db = getDb();

  if (session) {
    const [updated] = await db
      .update(users)
      .set({ role: "staff" })
      .where(eq(users.id, session.userId))
      .returning();
    await createSession({ userId: updated.id, name: updated.name, role: "staff", isGuest: session.isGuest });
  } else {
    const [user] = await db
      .insert(users)
      .values({ name: "Staff", role: "staff", isGuest: false })
      .returning();
    await createSession({ userId: user.id, name: user.name, role: "staff", isGuest: false });
  }

  redirect("/staff");
}

export async function restaurantLookup(formData: FormData) {
  const whatsapp = String(formData.get("whatsapp") || "").trim();
  if (!whatsapp) return { error: "Enter the WhatsApp number you registered with." };

  const listing = await getListingByWhatsapp(whatsapp);
  if (!listing) {
    redirect(`/partner/register?whatsapp=${encodeURIComponent(whatsapp)}`);
  }

  const db = getDb();
  let owner = listing.ownerId ? await db.query.users.findFirst({ where: eq(users.id, listing.ownerId) }) : null;
  if (!owner) {
    const [created] = await db
      .insert(users)
      .values({ name: listing.ownerName, role: "restaurant", isGuest: false, whatsapp })
      .returning();
    owner = created;
  }

  await createSession({ userId: owner!.id, name: owner!.name, role: "restaurant", isGuest: false });
  redirect("/partner/dashboard");
}
