"use client";

import { useState, useTransition } from "react";
import { setUserAdmin } from "@/lib/actions/admin-actions";
import { Button } from "@/components/ui/button";

export function AdminToggleButton({ userId, isAdmin }: { userId: string; isAdmin: boolean }) {
  const [admin, setAdmin] = useState(isAdmin);
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  if (confirming) {
    return (
      <div className="flex items-center gap-1 shrink-0">
        <Button
          type="button"
          variant="danger"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const result = await setUserAdmin(userId, !admin);
              if (!result?.error) setAdmin(!admin);
              setConfirming(false);
            })
          }
        >
          {pending ? "…" : admin ? "Yes, remove admin" : "Yes, make admin"}
        </Button>
        <Button type="button" variant="ghost" disabled={pending} onClick={() => setConfirming(false)}>
          Cancel
        </Button>
      </div>
    );
  }

  return (
    <Button type="button" variant="secondary" className="shrink-0" onClick={() => setConfirming(true)}>
      {admin ? "Remove admin" : "Make admin"}
    </Button>
  );
}
