"use client";

import { useState } from "react";

export function InviteFriendsLink({ username }: { username: string }) {
  const [copied, setCopied] = useState(false);

  async function handleClick() {
    const url = `${window.location.origin}/sign-up?ref=${encodeURIComponent(username)}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Join me on Mala", text: "Come see where I've been eating.", url });
        return;
      } catch {
        return;
      }
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <button type="button" onClick={handleClick} className="text-xs font-semibold text-dark underline self-start">
      {copied ? "Invite link copied!" : "Invite friends"}
    </button>
  );
}
