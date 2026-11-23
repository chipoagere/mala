"use client";

import { useEffect } from "react";

// Catches errors thrown from the root layout itself (outside any route
// segment's own error.tsx) — must render its own <html>/<body> since the
// root layout that would normally provide them is what failed.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body style={{ background: "#fafafa", color: "#1a1a1a", fontFamily: "system-ui, sans-serif" }}>
        <main
          style={{
            minHeight: "100dvh",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 12,
            padding: 24,
            textAlign: "center",
          }}
        >
          <h1 style={{ fontSize: 18, fontWeight: 600 }}>Something went wrong</h1>
          <p style={{ fontSize: 14, color: "#8e8e8e", maxWidth: 320 }}>
            Mala hit an unexpected error. Try reloading the page.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: 8,
              background: "#1a1a1a",
              color: "white",
              borderRadius: 8,
              padding: "8px 16px",
              fontWeight: 600,
              fontSize: 14,
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
