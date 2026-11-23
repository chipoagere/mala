import Link from "next/link";

export function AppHeader({ title }: { title?: string }) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-dark/10 px-4 py-3 flex items-center justify-between">
      <span className="wordmark text-2xl">mala</span>
      {title && <span className="text-sm font-semibold text-muted">{title}</span>}
      <Link href="/people" aria-label="Find people" className="p-1 -m-1 text-dark">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth={2} />
          <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
        </svg>
      </Link>
    </header>
  );
}
