import Link from "next/link";

type UserSummary = { id: string; name: string; username: string; image?: string | null };

export function UserAvatar({ user, size = 40 }: { user: UserSummary; size?: number }) {
  if (user.image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={user.image}
        alt={user.name}
        style={{ width: size, height: size }}
        className="rounded-full object-cover shrink-0"
      />
    );
  }
  return (
    <div
      style={{ width: size, height: size }}
      className="rounded-full shrink-0 bg-gradient-to-br from-gold via-spice to-spice-dark p-[2px]"
    >
      <div className="w-full h-full rounded-full bg-white flex items-center justify-center text-xs font-semibold text-dark">
        {user.name.charAt(0).toUpperCase()}
      </div>
    </div>
  );
}

export function UserRow({ user, right }: { user: UserSummary; right?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 px-4 py-2.5">
      <Link href={`/u/${user.username}`} className="flex items-center gap-3 flex-1 min-w-0">
        <UserAvatar user={user} />
        <div className="min-w-0 leading-tight">
          <span className="font-semibold text-sm block truncate">{user.name}</span>
          <span className="text-xs text-muted block truncate">@{user.username}</span>
        </div>
      </Link>
      {right}
    </div>
  );
}
