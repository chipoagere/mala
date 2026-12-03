// Usernames are lowercase alphanumeric + hyphen (see slugify in
// auth-actions.ts), so that's what counts as a mention in free text.
const MENTION_RE = /@([a-z0-9-]{1,24})/gi;

export function extractMentionedUsernames(text: string): string[] {
  const seen = new Set<string>();
  for (const match of text.matchAll(MENTION_RE)) {
    seen.add(match[1].toLowerCase());
  }
  return [...seen];
}
