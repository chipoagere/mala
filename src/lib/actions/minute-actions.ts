"use server";

import { getDb } from "@/db";
import { withUserContext } from "@/db/rls";
import { minutes, minuteLikes } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getOrCreateRestaurant } from "@/lib/queries";
import { buildMinuteTags } from "@/lib/minutes";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { revalidatePath } from "next/cache";

export async function createMinute({
  placeId,
  videoUrl,
  thumbnailUrl,
  caption,
}: {
  placeId?: string | null;
  videoUrl: string;
  thumbnailUrl?: string | null;
  caption?: string | null;
}) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in to post." };
  const userId = session.user.id;

  const allowed = await checkRateLimit(`minute:${userId}`, RATE_LIMITS.minute.limit, RATE_LIMITS.minute.windowSeconds);
  if (!allowed) return { error: "You're posting too fast — try again in a bit." };

  if (!videoUrl) return { error: "Missing video." };
  const cleanCaption = (caption ?? "").trim().slice(0, 500) || null;

  const restaurant = placeId ? await getOrCreateRestaurant(placeId) : null;
  const tags = buildMinuteTags({ restaurant, caption: cleanCaption });

  const [minute] = await withUserContext(userId, (tx) =>
    tx
      .insert(minutes)
      .values({
        userId,
        restaurantId: restaurant?.id ?? null,
        videoUrl,
        thumbnailUrl: thumbnailUrl ?? null,
        caption: cleanCaption,
        tags,
      })
      .returning(),
  );

  revalidatePath("/minutes");
  return { ok: true, id: minute.id };
}

export async function deleteMinute(minuteId: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };

  const db = getDb();
  const minute = await db.query.minutes.findFirst({ where: eq(minutes.id, minuteId) });
  if (!minute || minute.userId !== session.user.id) return { error: "Not found." };

  await withUserContext(session.user.id, (tx) => tx.delete(minutes).where(eq(minutes.id, minuteId)));
  revalidatePath("/minutes");
  return { ok: true };
}

export async function likeMinute(minuteId: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };

  await withUserContext(session.user.id, (tx) =>
    tx.insert(minuteLikes).values({ minuteId, userId: session.user.id! }).onConflictDoNothing(),
  );
  return { ok: true };
}

export async function unlikeMinute(minuteId: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };

  await withUserContext(session.user.id, (tx) =>
    tx.delete(minuteLikes).where(and(eq(minuteLikes.minuteId, minuteId), eq(minuteLikes.userId, session.user.id!))),
  );
  return { ok: true };
}
