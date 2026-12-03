import { AppHeader } from "@/components/nav/app-header";
import { UserRow } from "@/components/user-row";
import { FollowButton } from "@/components/follow-button";

type ConnectionUser = {
  id: string;
  name: string;
  username: string;
  image?: string | null;
  isVerifiedFounder?: boolean | null;
};

export function ConnectionsList({
  title,
  emptyLabel,
  users,
  viewerId,
  followingSet,
  locked,
  lockedUsername,
}: {
  title: string;
  emptyLabel: string;
  users: ConnectionUser[];
  viewerId?: string | null;
  followingSet: Set<string>;
  locked?: boolean;
  lockedUsername?: string;
}) {
  return (
    <main className="flex-1 flex flex-col">
      <AppHeader title={title} />
      {locked ? (
        <p className="text-sm text-muted text-center px-6 py-10">
          This account is private. Follow @{lockedUsername} to see this.
        </p>
      ) : users.length === 0 ? (
        <p className="text-sm text-muted text-center mt-10 px-6">{emptyLabel}</p>
      ) : (
        <div className="divide-y divide-dark/10">
          {users.map((u) => (
            <UserRow
              key={u.id}
              user={u}
              right={
                viewerId && viewerId !== u.id ? (
                  <FollowButton targetUserId={u.id} targetUsername={u.username} initialFollowing={followingSet.has(u.id)} />
                ) : undefined
              }
            />
          ))}
        </div>
      )}
    </main>
  );
}
