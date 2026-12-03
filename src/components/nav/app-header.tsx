import Link from "next/link";
import { auth } from "@/lib/auth";
import { getUnreadNotificationCount, getUnreadMessageCount } from "@/lib/queries";

export async function AppHeader({ title }: { title?: string }) {
  const session = await auth();
  const [unread, unreadMessages] = session?.user?.id
    ? await Promise.all([getUnreadNotificationCount(session.user.id), getUnreadMessageCount(session.user.id)])
    : [0, 0];

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-dark/10 px-4 py-3 flex items-center justify-between">
      <span className="wordmark text-2xl">mala</span>
      {title && <span className="text-sm font-semibold text-muted">{title}</span>}
      <div className="flex items-center gap-3">
        <Link href="/people" aria-label="Find people" className="p-1 -m-1 text-dark">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth={2} />
            <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
          </svg>
        </Link>
        {session?.user && (
          <Link href="/messages" aria-label="Messages" className="relative p-1 -m-1 text-dark">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <rect x="3" y="4" width="18" height="13" rx="3" stroke="currentColor" strokeWidth={1.8} />
              <path d="M8 17v4l5-4Z" fill="currentColor" stroke="none" />
            </svg>
            {unreadMessages > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-dark text-white text-[9px] font-bold flex items-center justify-center">
                {unreadMessages > 9 ? "9+" : unreadMessages}
              </span>
            )}
          </Link>
        )}
        {session?.user && (
          <Link href="/notifications" aria-label="Notifications" className="relative p-1 -m-1 text-dark">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path
                d="M6 9a6 6 0 1 1 12 0c0 3.2 1 5 1.5 5.8a1 1 0 0 1-.9 1.7H5.4a1 1 0 0 1-.9-1.7C5 14 6 12.2 6 9Z"
                stroke="currentColor"
                strokeWidth={1.8}
                strokeLinejoin="round"
              />
              <path d="M9.5 19a2.5 2.5 0 0 0 5 0" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" />
            </svg>
            {unread > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-dark text-white text-[9px] font-bold flex items-center justify-center">
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </Link>
        )}
      </div>
    </header>
  );
}
