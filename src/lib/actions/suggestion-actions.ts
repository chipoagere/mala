"use server";

import { getDb } from "@/db";
import { withUserContext } from "@/db/rls";
import { placeSuggestions, restaurants } from "@/db/schema";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";

export async function suggestNewPlace(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };

  const name = String(formData.get("name") || "").trim().slice(0, 120);
  const category = String(formData.get("category") || "").trim().slice(0, 80);
  const note = String(formData.get("note") || "").trim().slice(0, 500) || null;
  const lat = formData.get("lat") ? Number(formData.get("lat")) : null;
  const lng = formData.get("lng") ? Number(formData.get("lng")) : null;

  if (!name) return { error: "Tell us the restaurant's name." };

  await withUserContext(session.user.id, (tx) =>
    tx.insert(placeSuggestions).values({
      type: "new_place",
      submittedBy: session.user.id!,
      name,
      category: category || null,
      note,
      lat: Number.isFinite(lat) ? lat : null,
      lng: Number.isFinite(lng) ? lng : null,
    }),
  );

  return { ok: true };
}

export async function suggestCorrection(restaurantId: string, formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };

  const db = getDb();
  const restaurant = await db.query.restaurants.findFirst({ where: eq(restaurants.id, restaurantId) });
  if (!restaurant) return { error: "Restaurant not found." };

  const name = String(formData.get("name") || "").trim().slice(0, 120) || null;
  const category = String(formData.get("category") || "").trim().slice(0, 80) || null;
  const note = String(formData.get("note") || "").trim().slice(0, 500) || null;

  if (!name && !category && !note) return { error: "Add what should change." };

  await withUserContext(session.user.id, (tx) =>
    tx.insert(placeSuggestions).values({
      type: "correction",
      restaurantId,
      submittedBy: session.user.id!,
      name,
      category,
      note,
    }),
  );

  return { ok: true };
}
