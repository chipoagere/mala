"use server";

import { getDb } from "@/db";
import { withUserContext } from "@/db/rls";
import { conversations, messages, users } from "@/db/schema";
import { and, eq, isNull, ne } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { isBlocked } from "@/lib/queries";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";

// user1Id/user2Id are stored with the smaller uuid first so a pair only
// ever gets one conversation row regardless of who started it.
function orderedPair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

export async function getOrCreateConversation(otherUserId: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };
  const userId = session.user.id;
  if (userId === otherUserId) return { error: "You can't message yourself." };

  if (await isBlocked(userId, otherUserId)) return { error: "You can't message this user." };

  const db = getDb();
  const other = await db.query.users.findFirst({ where: eq(users.id, otherUserId) });
  if (!other) return { error: "User not found." };

  // conversations' SELECT policy filters on current_setting('app.user_id')::uuid
  // — that cast throws on a plain (no-context) read, so every read here goes
  // through withUserContext, same as saves/notifications/reports elsewhere.
  const [user1Id, user2Id] = orderedPair(userId, otherUserId);
  const existing = await withUserContext(userId, (tx) =>
    tx.query.conversations.findFirst({
      where: and(eq(conversations.user1Id, user1Id), eq(conversations.user2Id, user2Id)),
    }),
  );
  if (existing) return { ok: true, id: existing.id };

  const [created] = await withUserContext(userId, (tx) =>
    tx.insert(conversations).values({ user1Id, user2Id }).onConflictDoNothing().returning(),
  );
  if (created) return { ok: true, id: created.id };

  // Lost a race with the other participant creating it at the same moment.
  const row = await withUserContext(userId, (tx) =>
    tx.query.conversations.findFirst({
      where: and(eq(conversations.user1Id, user1Id), eq(conversations.user2Id, user2Id)),
    }),
  );
  if (!row) return { error: "Couldn't start conversation." };
  return { ok: true, id: row.id };
}

export async function sendMessage(conversationId: string, formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };
  const userId = session.user.id;

  const body = String(formData.get("body") || "").trim().slice(0, 2000);
  if (!body) return { error: "Say something first." };

  const allowed = await checkRateLimit(`message:${userId}`, RATE_LIMITS.message.limit, RATE_LIMITS.message.windowSeconds);
  if (!allowed) return { error: "You're messaging too fast — try again in a bit." };

  const conversation = await withUserContext(userId, (tx) =>
    tx.query.conversations.findFirst({ where: eq(conversations.id, conversationId) }),
  );
  if (!conversation) return { error: "Conversation not found." };
  if (conversation.user1Id !== userId && conversation.user2Id !== userId) return { error: "Conversation not found." };

  const otherUserId = conversation.user1Id === userId ? conversation.user2Id : conversation.user1Id;
  if (await isBlocked(userId, otherUserId)) return { error: "You can't message this user." };

  const [message] = await withUserContext(userId, async (tx) => {
    const [inserted] = await tx.insert(messages).values({ conversationId, senderId: userId, body }).returning();
    await tx.update(conversations).set({ lastMessageAt: new Date() }).where(eq(conversations.id, conversationId));
    return [inserted];
  });

  revalidatePath("/messages");
  revalidatePath(`/messages/${conversationId}`);
  return { ok: true, message: { id: message.id, body: message.body, createdAt: message.createdAt.toISOString() } };
}

export async function markConversationRead(conversationId: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };
  const userId = session.user.id;

  await withUserContext(userId, (tx) =>
    tx
      .update(messages)
      .set({ readAt: new Date() })
      .where(and(eq(messages.conversationId, conversationId), ne(messages.senderId, userId), isNull(messages.readAt))),
  );

  revalidatePath("/messages");
  return { ok: true };
}
