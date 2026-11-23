"use client";

import { useTransition } from "react";
import { resolveReport } from "@/lib/actions/admin-actions";
import { Button } from "@/components/ui/button";

type Report = {
  id: string;
  targetType: "user" | "post" | "comment";
  reason: string;
  createdAt: Date;
  reporter: { name: string; username: string };
  reportedUser: { name: string; username: string } | null;
  reportedPost: { caption: string | null; dishName: string | null; user: { name: string }; restaurant: { name: string } } | null;
  reportedComment: { body: string; user: { name: string } } | null;
};

function targetSummary(r: Report) {
  if (r.targetType === "user" && r.reportedUser) return `User @${r.reportedUser.username} (${r.reportedUser.name})`;
  if (r.targetType === "post" && r.reportedPost) {
    return `Post by ${r.reportedPost.user.name} at ${r.reportedPost.restaurant.name}: "${r.reportedPost.caption ?? r.reportedPost.dishName ?? ""}"`;
  }
  if (r.targetType === "comment" && r.reportedComment) {
    return `Comment by ${r.reportedComment.user.name}: "${r.reportedComment.body}"`;
  }
  return "Content already removed.";
}

export function ReportRow({ report }: { report: Report }) {
  const [pending, startTransition] = useTransition();

  return (
    <div className="border border-dark/10 rounded-lg p-3 flex flex-col gap-1.5">
      <p className="text-xs text-muted uppercase tracking-wide font-semibold">{report.targetType}</p>
      <p className="text-sm">{targetSummary(report)}</p>
      <p className="text-xs text-muted">
        Reported by {report.reporter.name} (@{report.reporter.username}): {report.reason}
      </p>
      <div className="flex gap-2 mt-1">
        <Button
          type="button"
          variant="secondary"
          disabled={pending}
          onClick={() => startTransition(async () => { await resolveReport(report.id, "dismiss"); })}
        >
          Dismiss
        </Button>
        {report.targetType !== "user" && (
          <Button
            type="button"
            variant="danger"
            disabled={pending}
            onClick={() => startTransition(async () => { await resolveReport(report.id, "remove"); })}
          >
            Remove content
          </Button>
        )}
      </div>
    </div>
  );
}
