"use client";

import { useState, useTransition } from "react";
import { createPost } from "@/lib/actions/post-actions";
import { Button } from "@/components/ui/button";
import { RatingFacePicker } from "@/components/mala-rating-faces";
import { TagFriendsInput } from "@/components/tag-friends-input";

export function PostForm({ placeId }: { placeId: string }) {
  const [rating, setRating] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  async function handleSubmit(formData: FormData) {
    setError(null);
    if (!rating) {
      setError("Pick a rating first.");
      return;
    }
    formData.set("rating", String(rating));
    startTransition(async () => {
      const result = await createPost(placeId, formData);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <form action={handleSubmit} className="flex flex-col gap-4">
      <div>
        <label className="text-xs font-semibold text-muted uppercase tracking-wide">How was it?</label>
        <div className="mt-2">
          <RatingFacePicker value={rating} onChange={setRating} />
        </div>
      </div>

      <input
        name="dishName"
        placeholder="What did you order?"
        className="field"
      />

      <textarea
        name="caption"
        placeholder="Say something about it…"
        rows={3}
        className="field resize-none"
      />

      <TagFriendsInput />

      <div>
        <label className="text-xs font-semibold text-muted uppercase tracking-wide">Photos</label>
        <input
          type="file"
          name="photos"
          accept="image/*"
          multiple
          className="mt-2 block w-full text-sm"
        />
      </div>

      {error && <p className="text-xs text-dark font-semibold underline decoration-dark/30">{error}</p>}

      <Button type="submit" disabled={pending}>
        {pending ? "Posting…" : "Post"}
      </Button>
    </form>
  );
}
