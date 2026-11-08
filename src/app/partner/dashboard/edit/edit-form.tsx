"use client";

import { useState, useTransition } from "react";
import { editListing } from "@/lib/actions/restaurant-actions";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { OptionCard } from "@/components/ui/option-card";
import type { restaurants } from "@/db/schema";

type Listing = typeof restaurants.$inferSelect;

export function EditForm({ listing }: { listing: Listing }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [halalAnswer, setHalalAnswer] = useState(listing.halalAnswer);
  const [plan, setPlan] = useState(listing.plan);

  function handleSubmit(formData: FormData) {
    setError(null);
    formData.set("halalAnswer", halalAnswer);
    formData.set("plan", plan);
    startTransition(async () => {
      const res = await editListing(listing.id, formData);
      if (res?.error) setError(res.error);
    });
  }

  return (
    <Card className="w-full max-w-md">
      <h1 className="font-extrabold text-xl mb-4">Edit your listing</h1>
      <form action={handleSubmit} className="flex flex-col gap-3">
        <input name="name" defaultValue={listing.name} required className="field" />
        <input name="cuisine" defaultValue={listing.cuisine} required className="field" />
        <input name="area" defaultValue={listing.area} required className="field" />
        <input name="address" defaultValue={listing.address} required className="field" />
        <input name="ownerName" defaultValue={listing.ownerName} required className="field" />
        <input name="whatsapp" defaultValue={listing.whatsapp} required className="field" />

        <div>
          <p className="text-sm font-bold mb-2">Update photo</p>
          <input name="photo" type="file" accept="image/*" className="text-sm" />
        </div>

        <div>
          <p className="text-sm font-bold mb-2">Halal status</p>
          <div className="grid grid-cols-3 gap-2">
            <OptionCard label="Certified" selected={halalAnswer === "certified"} onClick={() => setHalalAnswer("certified")} />
            <OptionCard label="Friendly" selected={halalAnswer === "friendly"} onClick={() => setHalalAnswer("friendly")} />
            <OptionCard label="Not halal" selected={halalAnswer === "none"} onClick={() => setHalalAnswer("none")} />
          </div>
        </div>

        <div>
          <p className="text-sm font-bold mb-2">Plan</p>
          <div className="grid grid-cols-2 gap-2">
            <OptionCard label="Free" selected={plan === "free"} onClick={() => setPlan("free")} />
            <OptionCard label="Featured" sublabel="$20/mo" selected={plan === "featured"} onClick={() => setPlan("featured")} />
          </div>
        </div>

        {error && <p className="text-xs text-spice font-bold">{error}</p>}
        <Button type="submit" disabled={pending} className="mt-2">
          {pending ? "Saving…" : "Save changes"}
        </Button>
      </form>
    </Card>
  );
}
