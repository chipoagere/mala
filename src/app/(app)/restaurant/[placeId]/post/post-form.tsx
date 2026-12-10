"use client";

import { useState, useTransition } from "react";
import { createPost } from "@/lib/actions/post-actions";
import { Button } from "@/components/ui/button";
import { RatingFacePicker } from "@/components/mala-rating-faces";
import { TagFriendsInput } from "@/components/tag-friends-input";

const WHEN_OPTIONS = [
  { label: "Now", minutes: 0 },
  { label: "In 1 hour", minutes: 60 },
  { label: "Tonight", minutes: 240 },
  { label: "Tomorrow", minutes: 1440 },
];

export function PostForm({ placeId, isPrivate }: { placeId: string; isPrivate: boolean }) {
  const [rating, setRating] = useState<number | null>(null);
  const [delayMinutes, setDelayMinutes] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const audience = isPrivate ? "Only your followers" : "Anyone on Mala";
  const whenOption = WHEN_OPTIONS.find((opt) => opt.minutes === delayMinutes);
  const visibleAtLabel = delayMinutes === 0 ? "as soon as you post" : `${whenOption?.label.toLowerCase()}`;

  async function handleSubmit(formData: FormData) {
    setError(null);
    if (!rating) {
      setError("Pick a rating first.");
      return;
    }
    formData.set("rating", String(rating));
    formData.set("delayMinutes", String(delayMinutes));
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

      <div>
        <label className="text-xs font-semibold text-muted uppercase tracking-wide">When should this post?</label>
        <p className="text-xs text-muted mt-0.5">
          Posting never shares your live location — choose &quot;later&quot; to share after you&apos;ve left.
        </p>
        <div className="flex gap-2 mt-2 flex-wrap">
          {WHEN_OPTIONS.map((opt) => (
            <button
              key={opt.minutes}
              type="button"
              onClick={() => setDelayMinutes(opt.minutes)}
              className={`pill text-xs font-semibold px-3 py-1.5 border ${
                delayMinutes === opt.minutes ? "bg-dark text-white border-dark" : "border-dark/15 text-dark"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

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

      <p className="text-xs text-muted -mt-1" aria-live="polite">
        <span className="font-semibold text-dark">{audience}</span> will be able to see this, visible {visibleAtLabel}.
      </p>

      {error && <p className="text-xs text-dark font-semibold underline decoration-dark/30">{error}</p>}

      <Button type="submit" disabled={pending}>
        {pending ? "Posting…" : delayMinutes > 0 ? "Schedule post" : "Post"}
      </Button>
    </form>
  );
}
