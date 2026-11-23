"use client";

import { useState, useTransition } from "react";
import { updateProfile } from "@/lib/actions/user-actions";
import { Button } from "@/components/ui/button";

export function ProfileEditForm({ name, bio }: { name: string; bio: string | null }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!open) {
    return (
      <Button type="button" variant="secondary" onClick={() => setOpen(true)}>
        Edit profile
      </Button>
    );
  }

  return (
    <form
      action={(formData) => {
        setError(null);
        startTransition(async () => {
          const result = await updateProfile(formData);
          if (result?.error) setError(result.error);
          else setOpen(false);
        });
      }}
      className="flex flex-col gap-2 w-full max-w-xs text-left"
    >
      <input name="name" defaultValue={name} className="field" placeholder="Name" />
      <textarea name="bio" defaultValue={bio ?? ""} rows={2} className="field resize-none" placeholder="Bio" />
      {error && <p className="text-xs text-gold font-semibold">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending} className="flex-1">
          {pending ? "Saving…" : "Save"}
        </Button>
        <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
