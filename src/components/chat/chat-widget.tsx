"use client";

import { useEffect, useRef, useState } from "react";
import { DEFAULT_CENTER } from "@/lib/geo";

type Turn = { role: "user" | "assistant"; content: string };

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([
    { role: "assistant", content: "Heyyy, I'm Mala 👋 Ask me where to eat and I'll tell you straight." },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const coordsRef = useRef<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [turns, open]);

  useEffect(() => {
    if (!open || coordsRef.current || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        coordsRef.current = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      },
      () => {
        coordsRef.current = DEFAULT_CENTER;
      },
      { timeout: 5000 },
    );
  }, [open]);

  async function send() {
    const message = input.trim();
    if (!message || loading) return;
    setInput("");
    const nextTurns = [...turns, { role: "user" as const, content: message }];
    setTurns(nextTurns);
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          message,
          history: turns,
          lat: coordsRef.current?.lat ?? DEFAULT_CENTER.lat,
          lng: coordsRef.current?.lng ?? DEFAULT_CENTER.lng,
        }),
      });
      const data = await res.json();
      setTurns((t) => [...t, { role: "assistant", content: data.reply }]);
    } catch {
      setTurns((t) => [
        ...t,
        { role: "assistant", content: "Ugh, my brain just glitched for a sec. Try again?" },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label="Chat with Mala"
        className="fixed bottom-20 right-4 z-50 rounded-full bg-dark text-white shadow-lg w-14 h-14 flex items-center justify-center text-2xl hover:scale-105 transition"
      >
        {open ? "✕" : "💬"}
      </button>

      {open && (
        <div className="fixed bottom-36 right-4 left-4 sm:left-auto z-50 sm:w-[380px] h-[60vh] max-h-[520px] bg-white rounded-3xl shadow-2xl border border-dark/10 flex flex-col overflow-hidden">
          <div className="bg-dark text-white px-4 py-3 flex items-center gap-2">
            <div>
              <p className="font-extrabold text-sm leading-none">Ask Mala</p>
              <p className="text-xs opacity-70 mt-1">your food-finding friend</p>
            </div>
            <button onClick={() => setOpen(false)} className="ml-auto text-white/80 hover:text-white">
              ✕
            </button>
          </div>
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-2 bg-cream">
            {turns.map((t, i) => (
              <div
                key={i}
                className={`max-w-[85%] px-3 py-2 rounded-2xl text-sm ${
                  t.role === "user" ? "bg-dark text-white ml-auto" : "bg-white text-dark border border-dark/10"
                }`}
              >
                {t.content}
              </div>
            ))}
            {loading && <div className="text-xs text-muted px-2">Mala is typing…</div>}
          </div>
          <div className="p-3 flex gap-2 border-t border-dark/10">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send()}
              placeholder="Where should I eat?"
              className="flex-1 rounded-full border border-dark/15 px-4 py-2 text-sm outline-none focus:border-dark"
            />
            <button
              onClick={send}
              disabled={loading}
              className="rounded-full bg-dark text-white px-4 py-2 text-sm font-bold disabled:opacity-50"
            >
              Send
            </button>
          </div>
        </div>
      )}
    </>
  );
}
