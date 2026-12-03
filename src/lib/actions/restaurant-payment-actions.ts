"use server";

import { getDb } from "@/db";
import { withUserContext } from "@/db/rls";
import { restaurants, restaurantPayments } from "@/db/schema";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";

const FEATURED_PRICE_CENTS = 2000;
const FEATURED_PERIOD_DAYS = 30;

export async function submitManualPayment(restaurantId: string, formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };
  const userId = session.user.id;

  const db = getDb();
  const restaurant = await db.query.restaurants.findFirst({ where: eq(restaurants.id, restaurantId) });
  if (!restaurant || restaurant.ownerId !== userId) return { error: "Not found." };

  const reference = String(formData.get("reference") || "").trim().slice(0, 120);
  if (!reference) return { error: "Enter the payment reference you used." };

  await withUserContext(userId, (tx) =>
    tx.insert(restaurantPayments).values({
      restaurantId,
      submittedBy: userId,
      method: "manual",
      amountCents: FEATURED_PRICE_CENTS,
      reference,
      status: "pending",
    }),
  );

  revalidatePath("/restaurants/dashboard");
  return { ok: true };
}

export async function confirmRestaurantPayment(paymentId: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };
  const adminId = session.user.id;

  // restaurant_payments' SELECT policy casts current_setting('app.user_id')
  // to uuid — a plain (no-context) read crashes, same reasoning as
  // approveRestaurantClaim in restaurant-actions.ts.
  const periodStart = new Date();
  const periodEnd = new Date(periodStart.getTime() + FEATURED_PERIOD_DAYS * 24 * 60 * 60 * 1000);

  const found = await withUserContext(adminId, async (tx) => {
    const payment = await tx.query.restaurantPayments.findFirst({ where: eq(restaurantPayments.id, paymentId) });
    if (!payment) return false;
    await tx
      .update(restaurantPayments)
      .set({ status: "confirmed", confirmedBy: adminId, confirmedAt: periodStart, periodStart, periodEnd })
      .where(eq(restaurantPayments.id, paymentId));
    await tx
      .update(restaurants)
      .set({ featured: true, featuredUntil: periodEnd, featuredReminderSentAt: null })
      .where(eq(restaurants.id, payment.restaurantId));
    return true;
  });
  if (!found) return { error: "Payment not found." };

  revalidatePath("/admin/restaurants");
  return { ok: true };
}

export async function rejectRestaurantPayment(paymentId: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };
  const adminId = session.user.id;

  await withUserContext(adminId, (tx) =>
    tx.update(restaurantPayments).set({ status: "rejected", confirmedBy: adminId, confirmedAt: new Date() }).where(eq(restaurantPayments.id, paymentId)),
  );

  revalidatePath("/admin/restaurants");
  return { ok: true };
}
