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
      viewBox="0 0 20 20"
      fill="currentColor"
      className={`inline-block w-3.5 h-3.5 shrink-0 ${className}`}
      aria-label="Verified founding member"
    >
      <title>Verified founding member</title>
      <path
        fillRule="evenodd"
        d="M10 1.5l2.1 1.56 2.57-.3.9 2.44 2.44.9-.3 2.57L19.27 10l-1.56 2.1.3 2.57-2.44.9-.9 2.44-2.57-.3L10 18.5l-2.1-1.56-2.57.3-.9-2.44-2.44-.9.3-2.57L0.73 10l1.56-2.1-.3-2.57 2.44-.9.9-2.44 2.57.3L10 1.5zm-1.2 11.1l4.8-4.8-1.1-1.1-3.7 3.7-1.9-1.9-1.1 1.1 3 3z"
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
