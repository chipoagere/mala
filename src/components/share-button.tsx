"use client";

import { useEffect, useRef, useState } from "react";

// Uses the OS share sheet (Web Share API) where available — on a phone that
// sheet already lists WhatsApp, Instagram and everything else installed, and
// since the shared `url` carries Open Graph tags, those apps render a proper
// preview card/image rather than a bare link. Falls back to an explicit
// WhatsApp link + copy-link on desktop, where the Web Share API doesn't exist.
export function ShareButton({ title, text, path }: { title: string; text: string; path: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Resolved client-side so callers (server components included) can just
  // pass a relative path instead of reconstructing the request's origin.
  const url = typeof window !== "undefined" ? `${window.location.origin}${path}` : path;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function handleClick() {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, text, url });
      } catch {
        // User cancelled — not an error.
      }
      return;
    }
    setOpen((o) => !o);
  }

  return (
    <div ref={containerRef} className="relative">
      <button type="button" onClick={handleClick} className="text-dark/70" aria-label="Share">
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v14" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div className="absolute bottom-full left-0 mb-2 w-48 bg-white rounded-lg border border-dark/10 shadow-sm overflow-hidden z-10 fade-in">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="block px-3 py-2 text-sm hover:bg-cream border-b border-dark/5"
          >
            Share to WhatsApp
          </a>
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(url);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
            className="block w-full text-left px-3 py-2 text-sm hover:bg-cream"
          >
            {copied ? "Copied!" : "Copy link"}
          </button>
        </div>
      )}
    </div>
  );
}
