import "server-only";
import { Resend } from "resend";
import { logError } from "@/lib/log";

const resend = new Resend(process.env.RESEND_API_KEY);

// RESEND_EMAIL_DOMAIN is the domain this Resend resource was provisioned
// against (see `vercel integration add resend`) — sending "from" any other
// domain would get rejected as unverified.
const FROM = `Mala <no-reply@${process.env.RESEND_EMAIL_DOMAIN}>`;

// Fire-and-forget, like analytics.trackEvent: the caller already returns the
// same "check your email" message whether or not the account/send actually
// succeeds (see requestPasswordReset), so there's nothing to gain — and a
// slow or hanging provider call to lose — by making the request wait on
// this. The 8s timeout keeps a stalled provider call from running forever.
export function sendPasswordResetEmail(email: string, resetUrl: string) {
  resend.emails
    .send(
      {
        from: FROM,
        to: [email],
        subject: "Reset your Mala password",
        html: `
          <p>Someone asked to reset the password on this Mala account.</p>
          <p><a href="${resetUrl}">Click here to choose a new password</a>. This link works once and expires in 1 hour.</p>
          <p>If you didn't ask for this, you can ignore this email — your password won't change.</p>
        `,
      },
      { signal: AbortSignal.timeout(8000) },
    )
    .then(({ error }) => {
      // Resend returns its errors as a plain {message, name, statusCode}
      // object, not a JS Error — logError's `instanceof Error` check misses
      // it and falls back to `String(error)` (`[object Object]`), so the
      // useful fields are passed through explicitly here instead.
      if (error) logError("mail.sendPasswordResetEmail", error, { email, resendError: error.message, resendErrorName: error.name });
    })
    .catch((err) => logError("mail.sendPasswordResetEmail", err, { email }));
}

function escapeHtml(s: string) {
  const map: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return s.replace(/[&<>"']/g, (c) => map[c]);
}

const BATCH_SIZE = 100; // Resend's per-call limit for batch.send.

// Sends one distinct email per recipient (never a single email with everyone
// in "to", which would expose every recipient's address to every other
// recipient) via Resend's batch endpoint, chunked to its 100-per-call limit.
// Awaited by the caller (unlike sendPasswordResetEmail) since an admin
// broadcast is a deliberate, one-off click that should report back how many
// sends actually succeeded.
export async function sendBroadcastEmails(emails: string[], subject: string, body: string): Promise<{ sent: number; failed: number }> {
  const html = `<p>${escapeHtml(body).replace(/\n/g, "<br>")}</p>`;
  let sent = 0;
  let failed = 0;

  for (let i = 0; i < emails.length; i += BATCH_SIZE) {
    const chunk = emails.slice(i, i + BATCH_SIZE);
    try {
      // 'permissive' validation: an invalid address (a seed/test fixture
      // using @example.com, say) is skipped and reported per-index instead
      // of rejecting the whole chunk — 'strict' (the default) would fail
      // every address in the chunk over a single bad one.
      const { data, error } = await resend.batch.send(
        chunk.map((email) => ({ from: FROM, to: [email], subject, html })),
        { signal: AbortSignal.timeout(20_000), batchValidation: "permissive" },
      );
      if (error) {
        logError("mail.sendBroadcastEmails", error, { chunkSize: chunk.length, resendError: error.message });
        failed += chunk.length;
      } else {
        sent += data.data.length;
        failed += data.errors?.length ?? 0;
        for (const e of data.errors ?? []) {
          logError("mail.sendBroadcastEmails", e, { email: chunk[e.index], resendError: e.message });
        }
      }
    } catch (err) {
      logError("mail.sendBroadcastEmails", err, { chunkSize: chunk.length });
      failed += chunk.length;
    }
  }

  return { sent, failed };
}
