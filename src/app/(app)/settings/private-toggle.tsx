"use client";

import { useState, useTransition } from "react";
import { setPrivateAccount } from "@/lib/actions/user-actions";

export function PrivateAccountToggle({ initialPrivate }: { initialPrivate: boolean }) {
  const [isPrivate, setIsPrivate] = useState(initialPrivate);
  const [pending, startTransition] = useTransition();

  return (
    <label className="flex items-center justify-between gap-3">
      <span className="text-sm">
        Private account
        <span className="block text-xs text-muted">Only approved followers can see your posts and places.</span>
      </span>
      <input
        type="checkbox"
        checked={isPrivate}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.checked;
          setIsPrivate(next);
          startTransition(async () => {
            const result = await setPrivateAccount(next);
            if (result?.error) setIsPrivate(!next);
          });
        }}
        className="w-5 h-5 accent-dark"
      />
    </label>
  );
}
