import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { getNotificationsForUser } from "@/lib/queries";
import { AppHeader } from "@/components/nav/app-header";
import { UserAvatar } from "@/components/user-row";
import { timeAgo } from "@/lib/time";
import { MarkNotificationsRead } from "./mark-read";

function describe(n: Awaited<ReturnType<typeof getNotificationsForUser>>[number]) {
  const actorName = n.actor?.name ?? "Someone";
  switch (n.type) {
    case "follow":
      return `${actorName} started following you.`;
    case "like":
      return `${actorName} liked your post${n.post ? ` at ${n.post.restaurant.name}` : ""}.`;
    case "comment":
      return `${actorName} commented on your post${n.post ? ` at ${n.post.restaurant.name}` : ""}.`;
    case "tag":
      return `${actorName} tagged you in a post${n.post ? ` at ${n.post.restaurant.name}` : ""}.`;
    case "streak_risk":
      return "Your streak is about to break — post somewhere this week to keep it alive.";
    default:
      return "New notification.";
  }
}

function linkFor(n: Awaited<ReturnType<typeof getNotificationsForUser>>[number]) {
  if (n.type === "follow" && n.actor) return `/u/${n.actor.username}`;
  if (n.post) return `/restaurant/${n.post.restaurant.placeId}`;
  return undefined;
}

export default async function NotificationsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  const items = await getNotificationsForUser(session.user.id);

  return (
    <main className="flex-1 flex flex-col">
      <AppHeader title="Notifications" />
      <MarkNotificationsRead />

      <div className="flex flex-col divide-y divide-dark/10">
        {items.length === 0 ? (
          <p className="text-sm text-muted text-center mt-10 px-6">
            Nothing yet — likes, comments, follows and tags will show up here.
          </p>
        ) : (
          items.map((n) => {
            const href = linkFor(n);
            const content = (
              <div className={`flex items-center gap-3 px-4 py-3 ${!n.read ? "bg-cream" : ""}`}>
                {n.actor ? <UserAvatar user={n.actor} size={36} /> : <div className="w-9 h-9 rounded-full bg-cream shrink-0" />}
                <p className="flex-1 text-sm">{describe(n)}</p>
                <span className="text-xs text-muted shrink-0">{timeAgo(n.createdAt)}</span>
              </div>
            );
            return href ? (
              <Link key={n.id} href={href}>
                {content}
              </Link>
            ) : (
              <div key={n.id}>{content}</div>
            );
          })
        )}
      </div>
    </main>
  );
}
