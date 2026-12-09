"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function InviteFriendsLink({ username, className = "" }: { username: string; className?: string }) {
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
    <Button type="button" variant="secondary" onClick={handleClick} className={`self-start ${className}`}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
        <path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v14" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {copied ? "Invite link copied!" : "Invite a friend"}
    </Button>
  );
}
