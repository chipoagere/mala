"use client";

import { useState, useTransition } from "react";
import { staffSignIn } from "@/lib/actions/auth-actions";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function StaffLoginPage() {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const res = await staffSignIn(formData);
      if (res?.error) setError(res.error);
    });
  }

  return (
    <main className="flex-1 flex items-center justify-center px-6 bg-dark">
      <Card className="w-full max-w-xs">
        <h1 className="font-extrabold text-lg mb-1">Staff access</h1>
        <p className="text-xs text-muted mb-4">Enter the vetting team passcode.</p>
        <form action={handleSubmit} className="flex flex-col gap-3">
          <input
            name="passcode"
            type="password"
            autoFocus
            className="field"
            placeholder="Passcode"
          />
          {error && <p className="text-xs text-spice font-bold">{error}</p>}
          <Button type="submit" disabled={pending}>
            {pending ? "Checking…" : "Enter"}
          </Button>
        </form>
      </Card>
    </main>
  );
}
