"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { signIn, signUp } from "@/lib/actions/auth-actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MalaMascot } from "@/components/mascot";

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
      <div className="flex flex-col items-center gap-2 mb-4">
        <MalaMascot expression="happy" size={64} />
        <h1 className="font-extrabold text-xl">{mode === "sign-in" ? "Welcome back" : "Join Mala"}</h1>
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

        {error && <p className="text-xs text-spice font-bold">{error}</p>}

        <Button type="submit" disabled={pending} className="mt-1">
          {pending ? "One sec…" : mode === "sign-in" ? "Sign in" : "Create account"}
        </Button>
      </form>

      <p className="text-center text-xs text-muted mt-4">
        {mode === "sign-in" ? (
          <>
            New here?{" "}
            <Link href="/sign-up" className="underline font-bold">
              Create an account
            </Link>
          </>
        ) : (
          <>
            Already have one?{" "}
            <Link href="/sign-in" className="underline font-bold">
              Sign in
            </Link>
          </>
        )}
      </p>
    </Card>
  );
}
