"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { reportListing } from "@/lib/actions/user-actions";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export function ReportForm({ restaurantId, restaurantName }: { restaurantId: string; restaurantName: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      const res = await reportListing(restaurantId, formData);
      if (res?.error) setError(res.error);
      else setDone(true);
    });
  }

  if (done) {
    return (
      <Card className="w-full max-w-sm text-center">
        <p className="font-extrabold">Thanks — our vetting team will take a look.</p>
        <Button className="mt-4 w-full" onClick={() => router.push(`/explore/${restaurantId}`)}>
          Back
        </Button>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-sm">
      <h1 className="font-extrabold text-lg mb-1">Report an issue with {restaurantName}</h1>
      <p className="text-sm text-muted mb-4">Closed down? Wrong info? Not actually halal? Tell us.</p>
      <form action={handleSubmit} className="flex flex-col gap-3">
        <textarea
          name="reason"
          required
          rows={4}
          placeholder="What's wrong?"
          className="rounded-2xl border border-dark/15 px-4 py-2.5 text-sm outline-none focus:border-spice resize-none"
        />
        {error && <p className="text-xs text-spice font-bold">{error}</p>}
        <Button type="submit" variant="danger" disabled={pending}>
          {pending ? "Sending…" : "Submit report"}
        </Button>
      </form>
    </Card>
  );
}
