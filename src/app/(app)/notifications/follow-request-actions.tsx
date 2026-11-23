"use client";

import { useState, useTransition } from "react";
import { acceptFollowRequest, declineFollowRequest } from "@/lib/actions/follow-actions";
import { Button } from "@/components/ui/button";

export function FollowRequestActions({ followerId }: { followerId: string }) {
  const [hidden, setHidden] = useState(false);
  const [pending, startTransition] = useTransition();

  if (hidden) return null;

  return (
    <div className="flex gap-2">
      <Button
        type="button"
        disabled={pending}
        onClick={() => startTransition(async () => { await acceptFollowRequest(followerId); setHidden(true); })}
      >
        Accept
      </Button>
      <Button
        type="button"
        variant="secondary"
        disabled={pending}
        onClick={() => startTransition(async () => { await declineFollowRequest(followerId); setHidden(true); })}
      >
        Decline
      </Button>
    </div>
  );
}
