"use client";

import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MalaMascot } from "@/components/mascot";

export function AuthForm({ callbackUrl }: { callbackUrl: string }) {
  return (
    <Card className="w-full max-w-sm">
      <div className="flex flex-col items-center gap-2 mb-6">
        <MalaMascot expression="happy" size={64} />
        <h1 className="font-extrabold text-xl">Welcome to Mala</h1>
        <p className="text-sm text-muted text-center">
          Sign in to post, follow friends, and build your streak.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <Button
          type="button"
          variant="secondary"
          className="w-full"
          onClick={() => signIn("google", { callbackUrl })}
        >
          Continue with Google
        </Button>
        <Button
          type="button"
          variant="danger"
          className="w-full"
          onClick={() => signIn("apple", { callbackUrl })}
        >
          Continue with Apple
        </Button>
      </div>
    </Card>
  );
}
