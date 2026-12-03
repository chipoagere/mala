import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { getConversationsForUser } from "@/lib/queries";
import { AppHeader } from "@/components/nav/app-header";
import { UserAvatar } from "@/components/user-row";
import { timeAgo } from "@/lib/time";

export default async function MessagesPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  const conversations = await getConversationsForUser(session.user.id);

  return (
    <main className="flex-1 flex flex-col">
      <AppHeader title="Messages" />

      {conversations.length === 0 ? (
        <p className="text-sm text-muted text-center mt-10 px-6">
          No messages yet — visit a profile and tap &quot;Message&quot; to start a conversation.
        </p>
      ) : (
        <div className="flex flex-col divide-y divide-dark/10">
          {conversations.map((c) => (
            <Link key={c.id} href={`/messages/${c.id}`} className="flex items-center gap-3 px-4 py-3">
              <UserAvatar user={c.otherUser} size={44} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm truncate">{c.otherUser.name}</span>
                  {c.lastMessage && <span className="text-xs text-muted shrink-0">{timeAgo(c.lastMessage.createdAt)}</span>}
                </div>
                <p className={`text-sm truncate ${c.unreadCount > 0 ? "text-dark font-medium" : "text-muted"}`}>
                  {c.lastMessage?.body ?? "Say hello"}
                </p>
              </div>
              {c.unreadCount > 0 && (
                <span className="w-5 h-5 rounded-full bg-dark text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                  {c.unreadCount > 9 ? "9+" : c.unreadCount}
                </span>
              )}
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
