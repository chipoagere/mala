"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { blockUser } from "@/lib/actions/safety-actions";

export function BlockButton({ targetUserId, className = "" }: { targetUserId: string; className?: string }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  if (confirming) {
    return (
      <div className={`flex items-center gap-2 text-xs ${className}`}>
        <span className="text-muted">Block this user?</span>
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              await blockUser(targetUserId);
              router.refresh();
            })
          }
          className="font-semibold text-dark underline"
        >
          Confirm
        </button>
        <button type="button" onClick={() => setConfirming(false)} className="text-muted">
          Cancel
        </button>
      </div>
    );
  }

  return (
    <button type="button" onClick={() => setConfirming(true)} className={`text-xs text-muted underline ${className}`}>
      Block
    </button>
  );
}
