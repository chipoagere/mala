import Link from "next/link";

type UserSummary = {
  id: string;
  name: string;
  username: string;
  image?: string | null;
  isVerifiedFounder?: boolean | null;
};

export function VerifiedFounderBadge({ className = "text-primary" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={`inline-block w-3.5 h-3.5 shrink-0 ${className}`}
      aria-label="Verified founding member"
    >
      <title>Verified founding member</title>
      <path
        fillRule="evenodd"
        d="M8.603 3.799A4.49 4.49 0 0112 2.25c1.357 0 2.573.6 3.397 1.549a4.49 4.49 0 013.498 1.307 4.491 4.491 0 011.307 3.497A4.49 4.49 0 0121.75 12a4.49 4.49 0 01-1.549 3.397 4.491 4.491 0 01-1.307 3.497 4.491 4.491 0 01-3.497 1.307A4.49 4.49 0 0112 21.75a4.49 4.49 0 01-3.397-1.549 4.49 4.49 0 01-3.498-1.306 4.491 4.491 0 01-1.307-3.498A4.49 4.49 0 012.25 12c0-1.357.6-2.573 1.549-3.397a4.49 4.49 0 011.307-3.497 4.49 4.49 0 013.497-1.307zm7.007 6.387a.75.75 0 10-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 00-1.06 1.06l2.25 2.25a.75.75 0 001.14-.094l3.75-5.25z"
        clipRule="evenodd"
      />
    </svg>
  );
}

export function UserAvatar({ user, size = 40 }: { user: { name: string; image?: string | null }; size?: number }) {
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
      style={{ width: size, height: size, fontSize: Math.max(10, size * 0.38) }}
      className="rounded-full shrink-0 bg-cream flex items-center justify-center font-semibold text-dark"
    >
      {user.name.charAt(0).toUpperCase()}
    </div>
  );
}

export function UserRow({ user, right }: { user: UserSummary; right?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 px-4 py-2.5">
      <Link href={`/u/${user.username}`} className="flex items-center gap-3 flex-1 min-w-0">
        <UserAvatar user={user} />
        <div className="min-w-0 leading-tight">
          <span className="font-semibold text-sm flex items-center gap-1 truncate">
            <span className="truncate">{user.name}</span>
            {user.isVerifiedFounder && <VerifiedFounderBadge />}
          </span>
          <span className="text-xs text-muted block truncate">@{user.username}</span>
        </div>
      </Link>
      {right}
    </div>
  );
}
