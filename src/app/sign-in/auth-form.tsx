"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { signIn, signUp } from "@/lib/actions/auth-actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function AuthForm({ mode, callbackUrl }: { mode: "sign-in" | "sign-up"; callbackUrl: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  async function handleSubmit(formData: FormData) {
    setError(null);
    formData.set("callbackUrl", callbackUrl);
    startTransition(async () => {
      const action = mode === "sign-in" ? signIn : signUp;
      const result = await action(formData);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <Card className="w-full max-w-sm">
      <div className="flex flex-col items-center gap-1 mb-5">
        <span className="wordmark text-3xl">mala</span>
        <h1 className="text-sm text-muted">{mode === "sign-in" ? "Welcome back" : "Join Mala"}</h1>
      </div>

      <form action={handleSubmit} className="flex flex-col gap-3">
        {mode === "sign-up" && <input name="name" placeholder="Your name" required className="field" />}
        <input name="email" type="email" placeholder="Email" required className="field" />
        <input
          name="password"
          type="password"
          placeholder="Password"
          required
          minLength={6}
          className="field"
        />

        {mode === "sign-in" && (
          <Link href="/forgot-password" className="text-xs underline self-end -mt-1">
            Forgot password?
          </Link>
        )}

        {mode === "sign-up" && (
          <>
            <label className="flex items-start gap-2 text-xs text-muted">
              <input type="checkbox" name="ageConfirmed" required className="mt-0.5" />
              I confirm I&apos;m 16 years old or older.
            </label>
            <p className="text-xs text-muted">
              By creating an account you agree to the{" "}
              <Link href="/terms" className="underline">
                Terms of Service
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className="underline">
                Privacy Policy
              </Link>
              .
            </p>
          </>
        )}

        {error && <p className="text-xs text-dark font-semibold underline decoration-dark/30">{error}</p>}

        <Button type="submit" disabled={pending} className="mt-1">
          {pending ? "One sec…" : mode === "sign-in" ? "Sign in" : "Create account"}
        </Button>
      </form>

      <p className="text-center text-xs text-muted mt-4">
        {mode === "sign-in" ? (
          <>
            New here?{" "}
            <Link href="/sign-up" className="underline font-semibold">
              Create an account
            </Link>
          </>
        ) : (
          <>
            Already have one?{" "}
            <Link href="/sign-in" className="underline font-semibold">
              Sign in
            </Link>
          </>
        )}
      </p>
    </Card>
  );
}
