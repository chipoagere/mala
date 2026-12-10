"use client";

import { useState, useTransition } from "react";
import { sendBroadcast } from "@/lib/actions/admin-actions";
import { Button } from "@/components/ui/button";

type Step = "compose" | "confirm" | "done";

export function BroadcastForm({ recipientCount }: { recipientCount: number }) {
  const [step, setStep] = useState<Step>("compose");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ notified: number; emailed: number; emailFailed: number } | null>(null);
  const [pending, startTransition] = useTransition();

  if (step === "done" && result) {
    return (
      <div className="flex flex-col gap-2 text-sm">
        <p className="font-semibold">Sent.</p>
        <p className="text-muted">
          Notified {result.notified} account{result.notified === 1 ? "" : "s"} in-app and emailed {result.emailed}
          {result.emailFailed > 0 ? ` (${result.emailFailed} email${result.emailFailed === 1 ? "" : "s"} failed to send)` : ""}.
        </p>
        <Button
          type="button"
          variant="secondary"
          className="self-start mt-2"
          onClick={() => {
            setTitle("");
            setBody("");
            setResult(null);
            setStep("compose");
          }}
        >
          Send another
        </Button>
      </div>
    );
  }

  if (step === "confirm") {
    return (
      <div className="flex flex-col gap-3">
        <div className="rounded-lg border border-dark/10 bg-cream p-4">
          <p className="font-semibold text-sm">{title}</p>
          <p className="text-sm mt-1 whitespace-pre-wrap">{body}</p>
        </div>
        <p className="text-xs text-muted">
          This will immediately notify and email all {recipientCount} account{recipientCount === 1 ? "" : "s"} on Mala.
          This can&apos;t be undone.
        </p>
        {error && <p className="text-xs text-dark font-semibold underline decoration-dark/30">{error}</p>}
        <div className="flex gap-2">
          <Button
            type="button"
            variant="danger"
            disabled={pending}
            onClick={() => {
              setError(null);
              startTransition(async () => {
                const formData = new FormData();
                formData.set("title", title);
                formData.set("body", body);
                const res = await sendBroadcast(formData);
                if (res?.error) {
                  setError(res.error);
                  setStep("compose");
                } else if (res?.ok) {
                  setResult({ notified: res.notified, emailed: res.emailed, emailFailed: res.emailFailed });
                  setStep("done");
                }
              });
            }}
          >
            {pending ? "Sending…" : `Yes, send to ${recipientCount} accounts`}
          </Button>
          <Button type="button" variant="ghost" disabled={pending} onClick={() => setStep("compose")}>
            Back
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        if (!title.trim() || !body.trim()) {
          setError("Enter both a title and a message.");
          return;
        }
        setStep("confirm");
      }}
    >
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Title (e.g. New feature: Mala Minutes)"
        maxLength={200}
        className="field"
      />
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Message"
        rows={5}
        maxLength={2000}
        className="field resize-none"
      />
      {error && <p className="text-xs text-dark font-semibold underline decoration-dark/30">{error}</p>}
      <Button type="submit" className="self-start">
        Review & send
      </Button>
    </form>
  );
}
