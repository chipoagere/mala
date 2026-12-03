"use client";

import { useEffect, useState, useTransition } from "react";
import { submitManualPayment } from "@/lib/actions/restaurant-payment-actions";
import { Button } from "@/components/ui/button";

type Payment = {
  id: string;
  status: "pending" | "confirmed" | "rejected";
  reference: string | null;
  createdAt: Date;
};

export function UpgradePanel({ restaurantId, payments }: { restaurantId: string; payments: Payment[] }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [pending, startTransition] = useTransition();

  const hasPendingPayment = payments.some((p) => p.status === "pending") || submitted;

  return (
    <section className="rounded-xl border border-dark/10 p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold text-sm">Upgrade to Featured</h2>
          <p className="text-xs text-muted">$20/month, cancel any time — pinned at the top of the map and search.</p>
        </div>
        {!open && !hasPendingPayment && (
          <Button type="button" onClick={() => setOpen(true)} className="shrink-0">
            Upgrade
          </Button>
        )}
      </div>

      {hasPendingPayment && (
        <p className="text-xs text-muted mt-3">
          Payment submitted — we&apos;ll confirm it and switch Featured on within 48 hours.
        </p>
      )}

      {open && !hasPendingPayment && (
        <form
          action={(formData) => {
            setError(null);
            startTransition(async () => {
              const result = await submitManualPayment(restaurantId, formData);
              if (result?.error) setError(result.error);
              else setSubmitted(true);
            });
          }}
          className="flex flex-col gap-2 mt-3"
        >
          <div className="rounded-lg bg-cream p-3 text-xs flex flex-col gap-1">
            <PaymentInstructions />
          </div>
          <input name="reference" placeholder="Payment reference / transaction code" className="field" required />
          {error && <p className="text-xs text-dark font-semibold">{error}</p>}
          <div className="flex gap-2">
            <Button type="submit" disabled={pending}>
              {pending ? "Submitting…" : "I've paid — submit reference"}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}

// Payment instructions come from the server (env vars, never hard-coded) —
// fetched once since they're static config, not user data.
function PaymentInstructions() {
  const [instructions, setInstructions] = useState<{ ecocash: string | null; bank: string | null } | null>(null);

  useEffect(() => {
    fetch("/api/restaurants/payment-instructions")
      .then((res) => res.json())
      .then(setInstructions)
      .catch(() => setInstructions({ ecocash: null, bank: null }));
  }, []);

  if (instructions === null) return <p>Loading payment details…</p>;

  if (!instructions.ecocash && !instructions.bank) {
    return <p>Payment details aren&apos;t set up yet — contact Mala to arrange payment.</p>;
  }

  return (
    <>
      {instructions.ecocash && <p>EcoCash: {instructions.ecocash}</p>}
      {instructions.bank && <p>Bank transfer: {instructions.bank}</p>}
    </>
  );
}
