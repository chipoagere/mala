"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { getOrCreateConversation } from "@/lib/actions/message-actions";
import { Button } from "@/components/ui/button";

export function MessageButton({ targetUserId }: { targetUserId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleClick() {
    setError(null);
    startTransition(async () => {
      const result = await getOrCreateConversation(targetUserId);
      if (result?.error) {
        setError(result.error);
        return;
      }
      router.push(`/messages/${result.id}`);
    });
  }

  return (
    <div className="flex flex-col gap-1">
      <Button type="button" variant="secondary" onClick={handleClick} disabled={pending}>
        {pending ? "Opening…" : "Message"}
      </Button>
      {error && <p className="text-xs text-dark font-semibold">{error}</p>}
    </div>
  );
}
