"use client";

import { useState, useTransition } from "react";
import { followUser, unfollowUser } from "@/lib/actions/follow-actions";
import { Button } from "@/components/ui/button";

type FollowState = "none" | "pending" | "following";

export function FollowButton({
  targetUserId,
  targetUsername,
  initialFollowing,
  initialPending = false,
}: {
  targetUserId: string;
  targetUsername: string;
  initialFollowing: boolean;
  initialPending?: boolean;
}) {
  const [state, setState] = useState<FollowState>(initialPending ? "pending" : initialFollowing ? "following" : "none");
  const [pending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      variant={state === "none" ? "primary" : "secondary"}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          if (state === "none") {
            const result = await followUser(targetUserId, targetUsername);
            if (!result?.error) setState(result.pending ? "pending" : "following");
          } else {
            const result = await unfollowUser(targetUserId, targetUsername);
            if (!result?.error) setState("none");
          }
        })
      }
    >
      {state === "following" ? "Following" : state === "pending" ? "Requested" : "Follow"}
    </Button>
  );
}
