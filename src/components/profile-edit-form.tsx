"use client";

import { useState, useTransition } from "react";
import { useSession } from "next-auth/react";
import { updateProfile } from "@/lib/actions/user-actions";
import { Button } from "@/components/ui/button";

export function ProfileEditForm({
  name,
  username,
  bio,
  image,
}: {
  name: string;
  username: string;
  bio: string | null;
  image: string | null;
}) {
  const { update } = useSession();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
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
          if (result?.error) {
            setError(result.error);
          } else {
            await update();
            setPreview(null);
            setOpen(false);
          }
        });
      }}
      className="flex flex-col gap-2 w-full max-w-xs text-left"
    >
      <label className="self-center cursor-pointer">
        {preview || image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview ?? image ?? undefined} alt="" className="w-16 h-16 rounded-full object-cover" />
        ) : (
          <div className="w-16 h-16 rounded-full bg-cream flex items-center justify-center text-xs text-muted font-semibold">
            Add photo
          </div>
        )}
        <input
          type="file"
          name="avatar"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) setPreview(URL.createObjectURL(file));
          }}
        />
      </label>

      <input name="name" defaultValue={name} className="field" placeholder="Name" />
      <input name="username" defaultValue={username} className="field" placeholder="Username" />
      <textarea name="bio" defaultValue={bio ?? ""} rows={2} className="field resize-none" placeholder="Bio" />
      {error && <p className="text-xs text-dark font-semibold underline decoration-dark/30">{error}</p>}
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
