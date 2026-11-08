"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { signIn, signUp, continueAsGuest } from "@/lib/actions/auth-actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MalaMascot } from "@/components/mascot";

export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  async function handleSubmit(formData: FormData) {
    setError(null);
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
        {mode === "sign-up" && (
          <input
            name="name"
            placeholder="Your name"
            required
            className="rounded-full border border-dark/15 px-4 py-2.5 text-sm outline-none focus:border-spice"
          />
        )}
        <input
          name="email"
          type="email"
          placeholder="Email"
          required
          className="rounded-full border border-dark/15 px-4 py-2.5 text-sm outline-none focus:border-spice"
        />
        <input
          name="password"
          type="password"
          placeholder="Password"
          required
          minLength={6}
          className="rounded-full border border-dark/15 px-4 py-2.5 text-sm outline-none focus:border-spice"
        />

        {error && <p className="text-xs text-spice font-bold">{error}</p>}

        <Button type="submit" disabled={pending} className="mt-1">
          {pending ? "One sec…" : mode === "sign-in" ? "Sign in" : "Create account"}
        </Button>
      </form>

      <form action={continueAsGuest} className="mt-3">
        <Button type="submit" variant="ghost" className="w-full">
          Continue as guest
        </Button>
      </form>

      <p className="text-center text-xs text-muted mt-4">
        {mode === "sign-in" ? (
          <>
            New here? <Link href="/sign-up" className="underline font-bold">Create an account</Link>
          </>
        ) : (
          <>
            Already have one? <Link href="/sign-in" className="underline font-bold">Sign in</Link>
          </>
        )}
      </p>
    </Card>
  );
}
