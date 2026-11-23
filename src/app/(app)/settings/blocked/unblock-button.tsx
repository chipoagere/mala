"use client";

import { useState, useTransition } from "react";
import { unblockUser } from "@/lib/actions/safety-actions";
import { Button } from "@/components/ui/button";

export function UnblockButton({ targetUserId }: { targetUserId: string }) {
  const [hidden, setHidden] = useState(false);
  const [pending, startTransition] = useTransition();

  if (hidden) return null;

  return (
    <Button
      type="button"
      variant="secondary"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await unblockUser(targetUserId);
          if (!result?.error) setHidden(true);
        })
      }
    >
      Unblock
    </Button>
  );
}
