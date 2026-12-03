import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getMessagesForConversation } from "@/lib/queries";

export async function GET(_req: Request, { params }: { params: Promise<{ conversationId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const { conversationId } = await params;
  const data = await getMessagesForConversation(conversationId, session.user.id);
  if (!data) return NextResponse.json({ error: "Not found." }, { status: 404 });

  return NextResponse.json(data);
}
