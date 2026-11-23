"use client";

import { useTransition } from "react";
import { resolvePlaceSuggestion } from "@/lib/actions/admin-actions";
import { Button } from "@/components/ui/button";

type Suggestion = {
  id: string;
  type: "new_place" | "correction";
  name: string | null;
  category: string | null;
  note: string | null;
  submittedByUser: { name: string; username: string };
  restaurant: { name: string } | null;
};

export function SuggestionRow({ suggestion: s }: { suggestion: Suggestion }) {
  const [pending, startTransition] = useTransition();

  return (
    <div className="border border-dark/10 rounded-lg p-3 flex flex-col gap-1.5">
      <p className="text-xs text-muted uppercase tracking-wide font-semibold">
        {s.type === "new_place" ? "New place" : `Correction for ${s.restaurant?.name ?? "a place"}`}
      </p>
      <p className="text-sm">
        {s.name && <span className="font-semibold">{s.name}</span>} {s.category && `· ${s.category}`}
      </p>
      {s.note && <p className="text-xs text-muted">{s.note}</p>}
      <p className="text-xs text-muted">From {s.submittedByUser.name} (@{s.submittedByUser.username})</p>
      <Button
        type="button"
        variant="secondary"
        disabled={pending}
        onClick={() => startTransition(async () => { await resolvePlaceSuggestion(s.id); })}
        className="self-start mt-1"
      >
        Mark reviewed
      </Button>
    </div>
  );
}
