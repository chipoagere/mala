import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getMessagesForConversation } from "@/lib/queries";
import { markConversationRead } from "@/lib/actions/message-actions";
import { AppHeader } from "@/components/nav/app-header";
import { MessageThread } from "./message-thread";

export default async function ConversationPage({ params }: { params: Promise<{ conversationId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  const { conversationId } = await params;
  const data = await getMessagesForConversation(conversationId, session.user.id);
  if (!data) notFound();

  await markConversationRead(conversationId);

  return (
    <main className="flex-1 flex flex-col min-h-0">
      <AppHeader title={`@${data.otherUser.username}`} />
      <MessageThread conversationId={conversationId} viewerId={session.user.id} initial={data} />
    </main>
  );
}
