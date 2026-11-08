"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { logVettingVisit } from "@/lib/actions/admin-actions";

function ScoreRow({ name, label }: { name: string; label: string }) {
  const [value, setValue] = useState(4);
  return (
    <div className="flex items-center justify-between py-1">
      <span className="text-sm">{label}</span>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setValue(n)}
            className={`w-7 h-7 rounded-full text-xs font-bold ${
              value >= n ? "bg-gold text-dark" : "bg-white/10 text-white/40"
            }`}
          >
            {n}
          </button>
        ))}
      </div>
      <input type="hidden" name={name} value={value} />
    </div>
  );
}

export function VisitForm({ restaurantId, restaurantName }: { restaurantId: string; restaurantName: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const res = await logVettingVisit(restaurantId, formData);
      if (res?.error) setError(res.error);
    });
  }

  return (
    <div>
      <button onClick={() => router.back()} className="text-xs text-white/50 mb-3">
        ← back
      </button>
      <h1 className="font-extrabold text-xl mb-4">Log a visit · {restaurantName}</h1>

      <form action={handleSubmit} className="flex flex-col gap-4">
        <input
          name="vetterCode"
          placeholder="Your vetter code"
          required
          className="rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-sm outline-none"
        />

        <div className="bg-white/5 rounded-2xl p-3">
          <ScoreRow name="foodScore" label="Food" />
          <ScoreRow name="cleanlinessScore" label="Cleanliness" />
          <ScoreRow name="valueScore" label="Value" />
        </div>

        <label className="flex items-center justify-between bg-white/5 rounded-2xl p-3 text-sm">
          Would you send a stranger here?
          <select name="wouldSendStranger" className="bg-transparent text-right outline-none">
            <option value="yes">Yes</option>
            <option value="no">No</option>
          </select>
        </label>

        <div className="bg-white/5 rounded-2xl p-3 flex flex-col gap-2">
          <label className="flex items-center justify-between text-sm">
            Claims to be halal?
            <select name="claimsHalal" className="bg-transparent text-right outline-none">
              <option value="no">No</option>
              <option value="yes">Yes</option>
            </select>
          </label>
          <label className="flex items-center justify-between text-sm">
            Staff could explain it?
            <select name="staffCanExplain" className="bg-transparent text-right outline-none">
              <option value="no">No</option>
              <option value="yes">Yes</option>
            </select>
          </label>
          <input
            name="halalNotes"
            placeholder="Halal notes (optional)"
            className="rounded-xl bg-white/10 border border-white/10 px-3 py-2 text-sm outline-none"
          />
        </div>

        <textarea
          name="privateNote"
          placeholder="Private note (never shown to the restaurant)"
          rows={2}
          className="rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-sm outline-none resize-none"
        />

        <div className="bg-white/5 rounded-2xl p-3 flex flex-col gap-2">
          <p className="text-xs text-white/50 font-bold">Log or boost a dish (optional)</p>
          <input
            name="dishName"
            placeholder="Dish name"
            className="rounded-xl bg-white/10 border border-white/10 px-3 py-2 text-sm outline-none"
          />
          <input
            name="dishDescription"
            placeholder="Description"
            className="rounded-xl bg-white/10 border border-white/10 px-3 py-2 text-sm outline-none"
          />
          <div className="flex gap-2">
            <select name="vibe" className="flex-1 rounded-xl bg-white/10 border border-white/10 px-3 py-2 text-sm outline-none">
              <option value="">No vibe</option>
              <option value="spicy">Spicy</option>
              <option value="comforting">Comforting</option>
              <option value="sharing">Sharing</option>
            </select>
            <select name="mustOrder" className="flex-1 rounded-xl bg-white/10 border border-white/10 px-3 py-2 text-sm outline-none">
              <option value="no">Not a must-order</option>
              <option value="yes">Must order</option>
            </select>
          </div>
        </div>

        {error && <p className="text-xs text-spice font-bold">{error}</p>}
        <button
          type="submit"
          disabled={pending}
          className="pill bg-gold text-dark font-bold py-2.5 disabled:opacity-50"
        >
          {pending ? "Saving…" : "Save visit"}
        </button>
      </form>
    </div>
  );
}
