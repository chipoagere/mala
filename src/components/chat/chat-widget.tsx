"use client";

import { useEffect, useRef, useState } from "react";
import { MalaMascot } from "@/components/mascot";

type Turn = { role: "user" | "assistant"; content: string };

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([
    { role: "assistant", content: "Heyyy, I'm Mala 👋 Ask me where to eat and I'll tell you straight." },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [turns, open]);

  async function send() {
    const message = input.trim();
    if (!message || loading) return;
    setInput("");
    setTurns((t) => [...t, { role: "user", content: message }]);
    setLoading(true);

    let coords: { lat: number; lng: number } | null = null;
    try {
      coords = JSON.parse(localStorage.getItem("mala:coords") || "null");
    } catch {}
    const moods = JSON.parse(localStorage.getItem("mala:moods") || "[]");
    const distance = Number(localStorage.getItem("mala:distance") || 10);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          message,
          history: turns,
          moods,
          distance,
          lat: coords?.lat,
          lng: coords?.lng,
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
        className="fixed bottom-5 right-5 z-50 rounded-full bg-spice shadow-lg p-2 hover:scale-105 transition"
      >
        <MalaMascot expression="excited" size={48} floating={!open} />
      </button>

      {open && (
        <div className="fixed bottom-24 right-5 z-50 w-[90vw] max-w-sm h-[70vh] max-h-[560px] bg-white rounded-3xl shadow-2xl border border-dark/10 flex flex-col overflow-hidden">
          <div className="bg-spice text-white px-4 py-3 flex items-center gap-2">
            <MalaMascot expression="happy" size={32} />
            <div>
              <p className="font-extrabold text-sm leading-none">Ask Mala</p>
              <p className="text-xs opacity-80">your food-finding friend</p>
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
                  t.role === "user" ? "bg-spice text-white ml-auto" : "bg-white text-dark"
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
              className="flex-1 rounded-full border border-dark/15 px-4 py-2 text-sm outline-none focus:border-spice"
            />
            <button
              onClick={send}
              disabled={loading}
              className="rounded-full bg-spice text-white px-4 py-2 text-sm font-bold disabled:opacity-50"
            >
              Send
            </button>
          </div>
        </div>
      )}
    </>
  );
}
