"use client";

import { useTransition } from "react";
import { confirmRestaurantPayment, rejectRestaurantPayment } from "@/lib/actions/restaurant-payment-actions";
import { Button } from "@/components/ui/button";

type Payment = {
  id: string;
  amountCents: number;
  reference: string | null;
  createdAt: Date;
  restaurant: { name: string };
  submitter: { name: string; username: string };
};

export function PaymentRow({ payment }: { payment: Payment }) {
  const [pending, startTransition] = useTransition();

  return (
    <div className="border border-dark/10 rounded-lg p-3 flex flex-col gap-1.5">
      <p className="font-semibold text-sm">{payment.restaurant.name}</p>
      <p className="text-xs text-muted">
        ${(payment.amountCents / 100).toFixed(2)} · ref: {payment.reference} · from @{payment.submitter.username}
      </p>
      <div className="flex gap-2 mt-1">
        <Button
          type="button"
          variant="secondary"
          disabled={pending}
          onClick={() => startTransition(async () => { await confirmRestaurantPayment(payment.id); })}
        >
          Confirm payment
        </Button>
        <Button
          type="button"
          variant="danger"
          disabled={pending}
          onClick={() => startTransition(async () => { await rejectRestaurantPayment(payment.id); })}
        >
          Reject
        </Button>
      </div>
    </div>
  );
}
