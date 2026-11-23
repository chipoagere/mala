"use client";

import { useState, useTransition } from "react";
import { suggestNewPlace, suggestCorrection } from "@/lib/actions/suggestion-actions";
import { Button } from "@/components/ui/button";

type Props =
  | { mode: "new"; center?: { lat: number; lng: number } }
  | { mode: "correction"; restaurantId: string; currentName: string };

export function SuggestPlaceForm(props: Props) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (done) {
    return <p className="text-xs text-muted">Thanks — we&apos;ll take a look.</p>;
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-xs text-muted underline">
        {props.mode === "new" ? "Can't find your place? Add it" : "Something wrong with this listing?"}
      </button>
    );
  }

  async function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const result =
        props.mode === "new" ? await suggestNewPlace(formData) : await suggestCorrection(props.restaurantId, formData);
      if (result?.error) setError(result.error);
      else setDone(true);
    });
  }

  return (
    <form action={handleSubmit} className="flex flex-col gap-2 border border-dark/10 rounded-lg p-3">
      {props.mode === "new" ? (
        <>
          <input name="name" placeholder="Restaurant name" className="field" required />
          <input name="category" placeholder="Type of food (optional)" className="field" />
          {props.center && (
            <>
              <input type="hidden" name="lat" value={props.center.lat} />
              <input type="hidden" name="lng" value={props.center.lng} />
            </>
          )}
        </>
      ) : (
        <>
          <input name="name" placeholder={`Correct name (currently "${props.currentName}")`} className="field" />
          <input name="category" placeholder="Correct type of food" className="field" />
        </>
      )}
      <textarea name="note" placeholder="Anything else to tell us?" rows={2} className="field resize-none" />
      {error && <p className="text-xs text-dark font-semibold">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" variant="secondary" disabled={pending} className="flex-1">
          {pending ? "Sending…" : "Send"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
