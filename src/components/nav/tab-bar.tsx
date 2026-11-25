"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

function MapIcon({ active }: { active: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <path
        d="M12 21s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12Z"
        stroke="currentColor"
        strokeWidth={active ? 0 : 2}
        fill={active ? "currentColor" : "none"}
      />
      <circle cx="12" cy="9" r="2.5" fill={active ? "#fafafa" : "none"} stroke="currentColor" strokeWidth={active ? 0 : 2} />
    </svg>
  );
}

function FeedIcon({ active }: { active: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <rect x="3" y="3" width="18" height="18" rx="4" stroke="currentColor" strokeWidth={2} fill={active ? "currentColor" : "none"} />
      <path d="M8 3v18M3 9h18" stroke={active ? "#fafafa" : "currentColor"} strokeWidth={1.4} />
    </svg>
  );
}

function MinutesIcon({ active }: { active: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <rect x="4" y="2" width="16" height="20" rx="3" stroke="currentColor" strokeWidth={2} fill={active ? "currentColor" : "none"} />
      <path d="M10 8.5v7l6-3.5-6-3.5Z" fill={active ? "#fafafa" : "currentColor"} stroke="none" />
    </svg>
  );
}

function PlusIcon({ active }: { active: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <rect x="3" y="3" width="18" height="18" rx="6" stroke="currentColor" strokeWidth={2} fill={active ? "currentColor" : "none"} />
      <path
        d="M12 8v8M8 12h8"
        stroke={active ? "#fafafa" : "currentColor"}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </svg>
  );
}

function ProfileIcon({ active }: { active: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth={2} fill={active ? "currentColor" : "none"} />
      <path
        d="M4 20c1.5-4 5-6 8-6s6.5 2 8 6"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

const TABS = [
  { href: "/map", label: "Map", Icon: MapIcon },
  { href: "/feed", label: "Feed", Icon: FeedIcon },
  { href: "/minutes", label: "Minutes", Icon: MinutesIcon },
  { href: "/new-post", label: "Post", Icon: PlusIcon },
  { href: "/profile", label: "Profile", Icon: ProfileIcon },
];

export function TabBar() {
  const pathname = usePathname();

  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-dark/10 flex items-stretch"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      {TABS.map(({ href, label, Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            className={`flex-1 flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium ${
              active ? "text-dark" : "text-muted"
            }`}
          >
            <Icon active={active} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
