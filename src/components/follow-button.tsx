"use client";

import { useState, useTransition } from "react";
import { followUser, unfollowUser } from "@/lib/actions/follow-actions";
import { Button } from "@/components/ui/button";

export function FollowButton({
  targetUserId,
  targetUsername,
  initialFollowing,
}: {
  targetUserId: string;
  targetUsername: string;
  initialFollowing: boolean;
}) {
  const [following, setFollowing] = useState(initialFollowing);
  const [pending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      variant={following ? "secondary" : "primary"}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = following
            ? await unfollowUser(targetUserId, targetUsername)
            : await followUser(targetUserId, targetUsername);
          if (!result?.error) setFollowing(!following);
        })
      }
    >
      {following ? "Following" : "Follow"}
    </Button>
  );
}
