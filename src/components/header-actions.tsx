import Link from "next/link";
import { getSession } from "@/lib/session";

export async function HeaderActions() {
  const session = await getSession();
  return (
    <div className="flex items-center gap-3">
      <Link
        href="/profile"
        className="rounded-full bg-white/70 hover:bg-white w-9 h-9 flex items-center justify-center text-lg border border-dark/10"
        aria-label="Profile"
      >
        👤
      </Link>
      {session && (
        <span className="text-xs font-bold text-muted hidden sm:inline">{session.name}</span>
      )}
    </div>
  );
}
