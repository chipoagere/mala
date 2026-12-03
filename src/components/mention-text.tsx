import Link from "next/link";

const MENTION_RE = /@([a-z0-9-]{1,24})/gi;

// Renders free text with any `@username` substrings turned into profile
// links — used for post captions and comments. Linkifies optimistically
// (no DB check), same as most feeds do; an unknown username just 404s.
export function MentionText({ text, className }: { text: string; className?: string }) {
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let key = 0;

  for (const match of text.matchAll(MENTION_RE)) {
    const start = match.index ?? 0;
    if (start > lastIndex) parts.push(text.slice(lastIndex, start));
    const username = match[1];
    parts.push(
      <Link key={key++} href={`/u/${username.toLowerCase()}`} className="font-semibold text-primary hover:underline">
        @{username}
      </Link>,
    );
    lastIndex = start + match[0].length;
  }
  if (lastIndex < text.length) parts.push(text.slice(lastIndex));

  return <span className={className}>{parts}</span>;
}
