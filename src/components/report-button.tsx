"use client";

import { useState, useTransition } from "react";
import { reportUser, reportPost, reportComment } from "@/lib/actions/safety-actions";

type Props = { targetType: "user" | "post" | "comment"; targetId: string; label?: string; className?: string };

export function ReportButton({ targetType, targetId, label = "Report", className = "" }: Props) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (done) return <span className={`text-xs text-muted ${className}`}>Reported</span>;

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={`text-xs text-muted underline ${className}`}>
        {label}
      </button>
    );
  }

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <textarea
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="What's wrong with this?"
        rows={2}
        className="field text-xs resize-none"
      />
      {error && <p className="text-xs text-dark font-semibold">{error}</p>}
      <div className="flex gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              setError(null);
              const action = targetType === "user" ? reportUser : targetType === "post" ? reportPost : reportComment;
              const result = await action(targetId, reason);
              if (result?.error) setError(result.error);
              else setDone(true);
            })
          }
          className="text-xs font-semibold text-dark"
        >
          Submit
        </button>
        <button type="button" onClick={() => setOpen(false)} className="text-xs text-muted">
          Cancel
        </button>
      </div>
    </div>
  );
}
