"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { restaurantLookup } from "@/lib/actions/auth-actions";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MalaMascot } from "@/components/mascot";

export default function PartnerPage() {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const res = await restaurantLookup(formData);
      if (res?.error) setError(res.error);
    });
  }

  return (
    <main className="flex-1 flex items-center justify-center px-6">
      <Card className="w-full max-w-sm">
        <div className="flex flex-col items-center gap-2 mb-4">
          <MalaMascot expression="happy" size={64} />
          <h1 className="font-extrabold text-xl text-center">Get your restaurant on Mala</h1>
          <p className="text-sm text-muted text-center">
            We find new listings in person — enter your WhatsApp number to check your status or
            start a new listing.
          </p>
        </div>

        <form action={handleSubmit} className="flex flex-col gap-3">
          <input
            name="whatsapp"
            placeholder="WhatsApp number"
            required
            className="rounded-full border border-dark/15 px-4 py-2.5 text-sm outline-none focus:border-spice"
          />
          {error && <p className="text-xs text-spice font-bold">{error}</p>}
          <Button type="submit" disabled={pending}>
            {pending ? "Checking…" : "Continue"}
          </Button>
        </form>

        <Link href="/" className="block text-center text-xs text-muted underline mt-4">
          Back to Mala
        </Link>
      </Card>
    </main>
  );
}
