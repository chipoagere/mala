"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex-1 flex flex-col items-center justify-center px-6 text-center gap-3">
      <span className="wordmark text-2xl">mala</span>
      <h1 className="text-lg font-semibold">Something went wrong</h1>
      <p className="text-sm text-muted max-w-xs">
        That didn&apos;t load right. It&apos;s not you — try again in a moment.
      </p>
      <Button type="button" onClick={reset} className="mt-2">
        Try again
      </Button>
    </main>
  );
}
