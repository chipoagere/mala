"use client";

import { useTransition } from "react";
import { deletePost } from "@/lib/actions/post-actions";

export function DeletePostButton({ postId }: { postId: string }) {
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await deletePost(postId);
        })
      }
      className="text-xs text-muted underline shrink-0 disabled:opacity-50"
    >
      Delete
    </button>
  );
}
