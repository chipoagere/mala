"use client";

import Link from "next/link";

export function HeaderActions() {
  return (
    <Link
      href="/profile"
      className="rounded-full bg-white/70 hover:bg-white w-9 h-9 flex items-center justify-center text-lg border border-dark/10"
      aria-label="Profile"
    >
      👤
    </Link>
  );
}
