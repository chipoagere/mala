"use client";

import { useState, useTransition } from "react";
import { approveRestaurantClaim, rejectRestaurantClaim } from "@/lib/actions/restaurant-actions";
import { Button } from "@/components/ui/button";

type Claim = {
  id: string;
  contactName: string;
  role: string;
  phone: string;
  email: string;
  instagram: string | null;
  note: string | null;
  source: string | null;
  createdAt: Date;
  restaurant: { name: string; address: string };
  claimant: { name: string; username: string };
};

export function ClaimRow({ claim }: { claim: Claim }) {
  const [pending, startTransition] = useTransition();
  const [note, setNote] = useState("");
  const [rejecting, setRejecting] = useState(false);

  const needsManualReview = !!claim.note;

  return (
    <div className={`border rounded-lg p-3 flex flex-col gap-1.5 ${needsManualReview ? "border-dark" : "border-dark/10"}`}>
      {needsManualReview && (
        <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: "#c6342a" }}>
          Needs manual review
        </p>
      )}
      <p className="font-semibold text-sm">{claim.restaurant.name}</p>
      <p className="text-xs text-muted">{claim.restaurant.address}</p>
      <p className="text-xs text-muted">
        {claim.contactName} ({claim.role}) — {claim.phone} · {claim.email}
        {claim.instagram && ` · @${claim.instagram}`}
      </p>
      <p className="text-xs text-muted">
        Mala account: @{claim.claimant.username} · {claim.source ? `via ${claim.source}` : "direct"}
      </p>
      {claim.note && <p className="text-xs italic">{claim.note}</p>}

      {rejecting ? (
        <div className="flex flex-col gap-1.5 mt-1">
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Reason (optional)"
            className="field text-xs"
          />
          <div className="flex gap-2">
            <Button
              type="button"
              variant="danger"
              disabled={pending}
              onClick={() => startTransition(async () => { await rejectRestaurantClaim(claim.id, note); })}
            >
              Confirm reject
            </Button>
            <Button type="button" variant="ghost" onClick={() => setRejecting(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2 mt-1">
          <Button
            type="button"
            variant="secondary"
            disabled={pending}
            onClick={() => startTransition(async () => { await approveRestaurantClaim(claim.id); })}
          >
            Approve
          </Button>
          <Button type="button" variant="danger" disabled={pending} onClick={() => setRejecting(true)}>
            Reject
          </Button>
        </div>
      )}
    </div>
  );
}
