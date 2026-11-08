"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MOODS, DISTANCE_OPTIONS } from "@/lib/moods";
import { OptionCard } from "@/components/ui/option-card";
import { Button } from "@/components/ui/button";
import { MalaMascot } from "@/components/mascot";
import { HeaderActions } from "@/components/header-actions-client";

export default function MoodPage() {
  const router = useRouter();
  const [moods, setMoods] = useState<string[]>([]);
  const [distance, setDistance] = useState(5);

  useEffect(() => {
    try {
      const savedMoods = JSON.parse(localStorage.getItem("mala:moods") || "[]");
      const savedDistance = Number(localStorage.getItem("mala:distance") || 5);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (savedMoods.length) setMoods(savedMoods);
       
      if (savedDistance) setDistance(savedDistance);
    } catch {}

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          localStorage.setItem(
            "mala:coords",
            JSON.stringify({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
          );
        },
        () => {},
        { timeout: 5000 },
      );
    }
  }, []);

  function toggleMood(id: string) {
    setMoods((prev) => (prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]));
  }

  function go() {
    localStorage.setItem("mala:moods", JSON.stringify(moods));
    localStorage.setItem("mala:distance", String(distance));
    router.push("/explore");
  }

  return (
    <main className="flex-1 px-6 py-8 max-w-xl w-full mx-auto">
      <div className="flex justify-between items-center mb-6">
        <MalaMascot expression="thinking" size={56} />
        <HeaderActions />
      </div>

      <h1 className="text-2xl font-extrabold mb-1">What are you feeling?</h1>
      <p className="text-muted text-sm mb-5">Pick as many as you like — I&apos;ll match you up.</p>

      <div className="grid grid-cols-2 gap-3 mb-8">
        {MOODS.map((m) => (
          <OptionCard
            key={m.id}
            label={m.label}
            emoji={m.emoji}
            selected={moods.includes(m.id)}
            onClick={() => toggleMood(m.id)}
          />
        ))}
      </div>

      <h2 className="font-extrabold mb-3">How far will you go?</h2>
      <div className="flex gap-2 mb-8">
        {DISTANCE_OPTIONS.map((d) => (
          <button
            key={d}
            onClick={() => setDistance(d)}
            className={`pill px-4 py-2 text-sm font-bold border-2 ${
              distance === d ? "border-spice bg-spice text-white" : "border-dark/10 bg-white"
            }`}
          >
            {d} km
          </button>
        ))}
      </div>

      <Button onClick={go} className="w-full">
        Find me food
      </Button>
    </main>
  );
}
