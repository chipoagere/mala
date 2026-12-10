"use client";

import { useState, useTransition } from "react";
import { sendInAppBroadcast, sendEmailBroadcast } from "@/lib/actions/admin-actions";
import { Button } from "@/components/ui/button";

type ChannelStep = "idle" | "confirm" | "done";

// One send button per channel (in-app vs email), each with its own confirm
// step and its own result — sending one channel never implies or requires
// sending the other, so a resend after fixing a problem on one side (bad
// addresses, say) doesn't re-notify everyone in-app a second time.
function BroadcastChannel({
  title,
  body,
  confirmCopy,
  sendLabel,
  action,
  renderResult,
}: {
  title: string;
  body: string;
  confirmCopy: string;
  sendLabel: string;
  action: (formData: FormData) => Promise<Record<string, unknown>>;
  renderResult: (result: Record<string, unknown>) => React.ReactNode;
}) {
  const [step, setStep] = useState<ChannelStep>("idle");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [pending, startTransition] = useTransition();

  const disabled = !title.trim() || !body.trim();

  function handleConfirm() {
    setError(null);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("title", title);
      formData.set("body", body);
      const res = await action(formData);
      if (res?.error) {
        setError(String(res.error));
        setStep("idle");
      } else {
        setResult(res);
        setStep("done");
      }
    });
  }

  if (step === "done" && result) {
    return (
      <div className="text-sm">
        <p className="font-semibold">Sent.</p>
        <p className="text-muted mt-1">{renderResult(result)}</p>
        <Button type="button" variant="secondary" className="mt-2" onClick={() => setStep("idle")}>
          Send again
        </Button>
      </div>
    );
  }

  if (step === "confirm") {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-xs text-muted">{confirmCopy}</p>
        {error && <p className="text-xs text-dark font-semibold underline decoration-dark/30">{error}</p>}
        <div className="flex gap-2">
          <Button type="button" variant="danger" disabled={pending} onClick={handleConfirm}>
            {pending ? "Sending…" : `Yes, ${sendLabel.toLowerCase()}`}
          </Button>
          <Button type="button" variant="ghost" disabled={pending} onClick={() => setStep("idle")}>
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {error && <p className="text-xs text-dark font-semibold underline decoration-dark/30">{error}</p>}
      <Button type="button" disabled={disabled} className="self-start" onClick={() => setStep("confirm")}>
        {sendLabel}
      </Button>
    </div>
  );
}

export function BroadcastForm({ recipientCount }: { recipientCount: number }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  const plural = recipientCount === 1 ? "" : "s";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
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
      </div>

      <section className="flex flex-col gap-2 pt-4 border-t border-dark/10">
        <h2 className="text-xs font-semibold text-muted uppercase tracking-wide">In-app notification</h2>
        <p className="text-xs text-muted">Shows up on every account&apos;s Notifications page.</p>
        <BroadcastChannel
          title={title}
          body={body}
          sendLabel={`Send in-app to ${recipientCount} account${plural}`}
          confirmCopy={`This will immediately notify all ${recipientCount} account${plural} on Mala. This can't be undone.`}
          action={sendInAppBroadcast}
          renderResult={(r) => `Notified ${String(r.notified)} account${r.notified === 1 ? "" : "s"}.`}
        />
      </section>

      <section className="flex flex-col gap-2 pt-4 border-t border-dark/10">
        <h2 className="text-xs font-semibold text-muted uppercase tracking-wide">Email</h2>
        <p className="text-xs text-muted">One separate email per account — never a single email listing everyone.</p>
        <BroadcastChannel
          title={title}
          body={body}
          sendLabel={`Email ${recipientCount} account${plural}`}
          confirmCopy={`This will immediately email all ${recipientCount} account${plural} on Mala. This can't be undone.`}
          action={sendEmailBroadcast}
          renderResult={(r) =>
            `Emailed ${String(r.emailed)}${Number(r.emailFailed) > 0 ? ` (${String(r.emailFailed)} failed to send)` : ""}.`
          }
        />
      </section>
    </div>
  );
}
