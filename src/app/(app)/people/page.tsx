import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getSuggestedUsers } from "@/lib/queries";
import { AppHeader } from "@/components/nav/app-header";
import { UserSearch } from "@/components/user-search";
import { UserRow } from "@/components/user-row";
import { FollowButton } from "@/components/follow-button";
import { InviteFriendsLink } from "@/components/invite-friends-link";

export default async function PeoplePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  const suggestions = await getSuggestedUsers(session.user.id);

  return (
    <main className="flex-1 flex flex-col">
      <AppHeader title="People" />

      <div className="px-4 pt-4 flex flex-col gap-3">
        <UserSearch currentUserId={session.user.id} />
        <InviteFriendsLink username={session.user.username} />
      </div>

      <div className="mt-6">
        <h2 className="px-4 text-sm font-semibold text-muted">Suggested for you</h2>
        {suggestions.length === 0 ? (
          <p className="text-sm text-muted px-4 py-3">
            Follow a few people or post about places you&apos;ve been to get suggestions.
          </p>
        ) : (
          <div className="mt-1 divide-y divide-dark/10 border-t border-dark/10">
            {suggestions.map((user) => (
              <UserRow
                key={user.id}
                user={user}
                right={<FollowButton targetUserId={user.id} targetUsername={user.username} initialFollowing={false} />}
              />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
