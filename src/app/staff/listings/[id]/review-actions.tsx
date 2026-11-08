"use client";

import { useState, useTransition } from "react";
import { reviewListing } from "@/lib/actions/admin-actions";

export function ReviewActions({ restaurantId, canApprove }: { restaurantId: string; canApprove: boolean }) {
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function act(decision: "approved" | "changes_requested" | "rejected") {
    setError(null);
    const formData = new FormData();
    formData.set("reviewNote", note);
    startTransition(async () => {
      const res = await reviewListing(restaurantId, decision, formData);
      if (res?.error) setError(res.error);
    });
  }

  return (
    <div className="mt-8 border-t border-white/10 pt-5">
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Note for the owner (shown if you request changes or reject)"
        rows={3}
        className="w-full rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-sm outline-none resize-none"
      />
      {error && <p className="text-xs text-spice font-bold mt-2">{error}</p>}
      <div className="flex gap-2 mt-3">
        <button
          onClick={() => act("approved")}
          disabled={pending || !canApprove}
          title={canApprove ? "" : "Needs more vetting visits"}
          className="pill bg-green-600 text-white text-sm font-bold px-4 py-2 disabled:opacity-40"
        >
          Approve
        </button>
        <button
          onClick={() => act("changes_requested")}
          disabled={pending}
          className="pill bg-gold text-dark text-sm font-bold px-4 py-2 disabled:opacity-40"
        >
          Ask for fixes
        </button>
        <button
          onClick={() => act("rejected")}
          disabled={pending}
          className="pill bg-spice text-white text-sm font-bold px-4 py-2 disabled:opacity-40"
        >
          Reject
        </button>
      </div>
    </div>
  );
}
