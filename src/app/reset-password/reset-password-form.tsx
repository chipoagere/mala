"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { resetPassword } from "@/lib/actions/auth-actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function ResetPasswordForm({ token }: { token: string }) {
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  async function handleSubmit(formData: FormData) {
    setError(null);
    formData.set("token", token);
    startTransition(async () => {
      const result = await resetPassword(formData);
      if (result?.error) setError(result.error);
      else setDone(true);
    });
  }

  if (!token) {
    return (
      <Card className="w-full max-w-sm text-center">
        <p className="text-sm text-dark">That reset link is invalid.</p>
        <Link href="/forgot-password" className="text-xs underline font-semibold mt-2 inline-block">
          Request a new one
        </Link>
      </Card>
    );
  }

  if (done) {
    return (
      <Card className="w-full max-w-sm text-center flex flex-col gap-3">
        <p className="text-sm text-dark">Your password has been reset.</p>
        <Button type="button" onClick={() => router.push("/sign-in")}>
          Sign in
        </Button>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-sm">
      <div className="flex flex-col items-center gap-1 mb-5">
        <span className="wordmark text-3xl">mala</span>
        <h1 className="text-sm text-muted">Choose a new password</h1>
      </div>

      <form action={handleSubmit} className="flex flex-col gap-3">
        <input
          name="password"
          type="password"
          placeholder="New password"
          required
          minLength={6}
          className="field"
        />

        {error && <p className="text-xs text-dark font-semibold underline decoration-dark/30">{error}</p>}

        <Button type="submit" disabled={pending} className="mt-1">
          {pending ? "Saving…" : "Reset password"}
        </Button>
      </form>
    </Card>
  );
}
