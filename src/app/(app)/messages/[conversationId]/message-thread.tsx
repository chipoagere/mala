"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { sendMessage, markConversationRead } from "@/lib/actions/message-actions";
import { timeAgo } from "@/lib/time";

type Message = { id: string; body: string; senderId: string; createdAt: string };
type ThreadData = { otherUser: { id: string; name: string; username: string }; messages: Message[] };

const POLL_MS = 4000;

export function MessageThread({
  conversationId,
  viewerId,
  initial,
}: {
  conversationId: string;
  viewerId: string;
  initial: ThreadData;
}) {
  const [messages, setMessages] = useState(initial.messages);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages.length]);

  useEffect(() => {
    markConversationRead(conversationId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const interval = setInterval(async () => {
      if (document.hidden) return;
      try {
        const res = await fetch(`/api/messages/${conversationId}`, { cache: "no-store" });
        if (!res.ok) return;
        const data: ThreadData = await res.json();
        setMessages(data.messages);
        markConversationRead(conversationId);
      } catch {
        // Transient network blip — next tick retries.
      }
    }, POLL_MS);
    return () => clearInterval(interval);
  }, [conversationId]);

  function handleSend(formData: FormData) {
    setError(null);
    const body = String(formData.get("body") || "").trim();
    if (!body) return;
    setInput("");
    const optimistic: Message = { id: `optimistic-${Date.now()}`, body, senderId: viewerId, createdAt: new Date().toISOString() };
    setMessages((prev) => [...prev, optimistic]);
    startTransition(async () => {
      const result = await sendMessage(conversationId, formData);
      if (result?.error) {
        setError(result.error);
        setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
        setInput(body);
      }
    });
  }

  return (
    <>
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-3 py-4 flex flex-col gap-2">
        {messages.length === 0 ? (
          <p className="text-sm text-muted text-center mt-10">
            Say hi to {initial.otherUser.name.split(" ")[0]} 👋
          </p>
        ) : (
          messages.map((m) => {
            const mine = m.senderId === viewerId;
            return (
              <div key={m.id} className={`max-w-[80%] flex flex-col ${mine ? "ml-auto items-end" : "items-start"}`}>
                <div
                  className={`px-3 py-2 rounded-2xl text-sm whitespace-pre-wrap break-words ${
                    mine ? "bg-dark text-white" : "bg-cream text-dark"
                  }`}
                >
                  {m.body}
                </div>
                <span className="text-[10px] text-muted mt-0.5 px-1" suppressHydrationWarning>
                  {timeAgo(m.createdAt)}
                </span>
              </div>
            );
          })
        )}
      </div>

      <form action={handleSend} className="sticky bottom-16 bg-white border-t border-dark/10 p-3 flex items-center gap-2">
        <input
          name="body"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Message…"
          maxLength={2000}
          className="field flex-1"
          autoComplete="off"
        />
        <button type="submit" disabled={pending || !input.trim()} className="text-sm font-semibold text-dark shrink-0 disabled:opacity-50">
          Send
        </button>
      </form>
      {error && <p className="text-xs text-dark font-semibold px-3 pb-2">{error}</p>}
    </>
  );
}
