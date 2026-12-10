"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { requestPasswordReset } from "@/lib/actions/auth-actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function ForgotPasswordForm() {
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  async function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const result = await requestPasswordReset(formData);
      if (result?.error) setError(result.error);
      else if (result?.success) setSent(result.success);
    });
  }

  return (
    <Card className="w-full max-w-sm">
      <div className="flex flex-col items-center gap-1 mb-5">
        <span className="wordmark text-3xl">mala</span>
        <h1 className="text-sm text-muted">Reset your password</h1>
      </div>

      {sent ? (
        <p className="text-sm text-dark text-center">{sent}</p>
      ) : (
        <form action={handleSubmit} className="flex flex-col gap-3">
          <p className="text-xs text-muted">
            Enter the email on your account and we&apos;ll send you a link to choose a new password.
          </p>
          <input name="email" type="email" placeholder="Email" required className="field" />

          {error && <p className="text-xs text-dark font-semibold underline decoration-dark/30">{error}</p>}

          <Button type="submit" disabled={pending} className="mt-1">
            {pending ? "Sending…" : "Send reset link"}
          </Button>
        </form>
      )}

      <p className="text-center text-xs text-muted mt-4">
        <Link href="/sign-in" className="underline font-semibold">
          Back to sign in
        </Link>
      </p>
    </Card>
  );
}
