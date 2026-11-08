"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { submitRating } from "@/lib/actions/user-actions";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MalaMascot } from "@/components/mascot";

const OPTIONS: { label: string; expression: "sad" | "meh" | "happy" | "excited" | "crowned" }[] = [
  { label: "Nope", expression: "sad" },
  { label: "Meh", expression: "meh" },
  { label: "Yum", expression: "happy" },
  { label: "Wow", expression: "excited" },
  { label: "Best ever", expression: "crowned" },
];

export function RateForm({ restaurantId, restaurantName }: { restaurantId: string; restaurantName: string }) {
  const router = useRouter();
  const [rating, setRating] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    if (rating == null) {
      setError("Pick a rating first.");
      return;
    }
    formData.set("rating", String(rating));
    startTransition(async () => {
      const res = await submitRating(restaurantId, formData);
      if (res?.error) setError(res.error);
      else setDone(true);
    });
  }

  if (done) {
    return (
      <Card className="w-full max-w-sm text-center">
        <MalaMascot expression="excited" size={64} className="mx-auto" />
        <p className="font-extrabold mt-3">Thanks for the honesty!</p>
        <Button className="mt-4 w-full" onClick={() => router.push(`/explore/${restaurantId}`)}>
          Back to {restaurantName}
        </Button>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-sm">
      <h1 className="font-extrabold text-lg mb-1">How was {restaurantName}?</h1>
      <p className="text-sm text-muted mb-4">Be honest — other travellers are counting on you.</p>

      <div className="grid grid-cols-5 gap-2 mb-4">
        {OPTIONS.map((o, i) => (
          <button
            key={o.label}
            onClick={() => setRating(i)}
            className={`flex flex-col items-center gap-1 rounded-xl p-2 border-2 ${
              rating === i ? "border-spice bg-spice/10" : "border-transparent"
            }`}
          >
            <MalaMascot expression={o.expression} size={36} />
            <span className="text-[10px] font-bold">{o.label}</span>
          </button>
        ))}
      </div>

      <form action={handleSubmit} className="flex flex-col gap-3">
        <input
          name="dishName"
          placeholder="What did you order? (optional)"
          className="rounded-full border border-dark/15 px-4 py-2.5 text-sm outline-none focus:border-spice"
        />
        <textarea
          name="note"
          placeholder="Tell us more (optional)"
          rows={3}
          className="rounded-2xl border border-dark/15 px-4 py-2.5 text-sm outline-none focus:border-spice resize-none"
        />
        {error && <p className="text-xs text-spice font-bold">{error}</p>}
        <Button type="submit" disabled={pending}>
          {pending ? "Sending…" : "Submit rating"}
        </Button>
      </form>
    </Card>
  );
}
