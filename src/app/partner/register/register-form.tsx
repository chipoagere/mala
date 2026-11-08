"use client";

import { useState, useTransition, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { registerListing } from "@/lib/actions/restaurant-actions";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { OptionCard } from "@/components/ui/option-card";

type Place = { id: number; displayName: string; lat: number; lng: number };

export function RegisterForm() {
  const params = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [halalAnswer, setHalalAnswer] = useState<"certified" | "friendly" | "none">("none");
  const [plan, setPlan] = useState<"free" | "featured">("free");
  const [addressQuery, setAddressQuery] = useState("");
  const [places, setPlaces] = useState<Place[]>([]);
  const [picked, setPicked] = useState<Place | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (addressQuery.trim().length < 3) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPlaces([]);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(addressQuery)}`);
      const data = await res.json();
      setPlaces(data.results ?? []);
    }, 500);
  }, [addressQuery]);

  function handleSubmit(formData: FormData) {
    setError(null);
    if (picked) {
      formData.set("lat", String(picked.lat));
      formData.set("lng", String(picked.lng));
      if (!formData.get("address")) formData.set("address", picked.displayName);
    }
    startTransition(async () => {
      const res = await registerListing(formData);
      if (res?.error) setError(res.error);
    });
  }

  return (
    <main className="flex-1 flex items-center justify-center px-6 py-10">
      <Card className="w-full max-w-md">
        <h1 className="font-extrabold text-xl mb-1">Tell us about your restaurant</h1>
        <p className="text-sm text-muted mb-4">
          A Mala vetter will visit in person at least 3 times before you go live.
        </p>

        <form action={handleSubmit} className="flex flex-col gap-3">
          <input name="name" placeholder="Restaurant name" required className="field" />
          <input name="cuisine" placeholder="Cuisine (e.g. Zimbabwean, Pan-Asian)" required className="field" />
          <input name="area" placeholder="Area / neighbourhood" required className="field" />

          <div className="relative">
            <input
              name="address"
              placeholder="Full address"
              required
              value={addressQuery}
              onChange={(e) => {
                setAddressQuery(e.target.value);
                setPicked(null);
              }}
              className="field w-full"
            />
            {places.length > 0 && !picked && (
              <div className="absolute z-10 bg-white border border-dark/10 rounded-xl mt-1 w-full shadow-lg max-h-48 overflow-y-auto">
                {places.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setPicked(p);
                      setAddressQuery(p.displayName);
                      setPlaces([]);
                    }}
                    className="block w-full text-left px-3 py-2 text-xs hover:bg-cream"
                  >
                    {p.displayName}
                  </button>
                ))}
              </div>
            )}
          </div>

          <input name="ownerName" placeholder="Your name" required className="field" />
          <input name="whatsapp" defaultValue={params.get("whatsapp") ?? ""} placeholder="WhatsApp number" required className="field" />

          <div>
            <p className="text-sm font-bold mb-2">Best photo</p>
            <input name="photo" type="file" accept="image/*" className="text-sm" />
          </div>

          <div>
            <p className="text-sm font-bold mb-2">Halal status</p>
            <div className="grid grid-cols-3 gap-2">
              <OptionCard label="Certified" selected={halalAnswer === "certified"} onClick={() => setHalalAnswer("certified")} />
              <OptionCard label="Halal friendly" selected={halalAnswer === "friendly"} onClick={() => setHalalAnswer("friendly")} />
              <OptionCard label="Not halal" selected={halalAnswer === "none"} onClick={() => setHalalAnswer("none")} />
            </div>
          </div>
          <input type="hidden" name="halalAnswer" value={halalAnswer} />

          <div>
            <p className="text-sm font-bold mb-2">Plan</p>
            <div className="grid grid-cols-2 gap-2">
              <OptionCard label="Free" sublabel="Standard listing" selected={plan === "free"} onClick={() => setPlan("free")} />
              <OptionCard label="Featured" sublabel="$20/mo (beta)" selected={plan === "featured"} onClick={() => setPlan("featured")} />
            </div>
          </div>
          <input type="hidden" name="plan" value={plan} />

          {error && <p className="text-xs text-spice font-bold">{error}</p>}
          <Button type="submit" disabled={pending} className="mt-2">
            {pending ? "Submitting…" : "Submit for vetting"}
          </Button>
        </form>
      </Card>
    </main>
  );
}
