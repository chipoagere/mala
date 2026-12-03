"use client";

import { useState, useTransition } from "react";
import { updateRestaurantProfile, removeRestaurantPhoto } from "@/lib/actions/restaurant-actions";
import { Button } from "@/components/ui/button";
import { DIET_TAGS } from "@/lib/diet-tags";
import { DIET_TAG_LABELS } from "@/lib/place-labels";

const DAYS: [string, string][] = [
  ["mon", "Monday"],
  ["tue", "Tuesday"],
  ["wed", "Wednesday"],
  ["thu", "Thursday"],
  ["fri", "Friday"],
  ["sat", "Saturday"],
  ["sun", "Sunday"],
];

type RestaurantForForm = {
  id: string;
  ownerDescription: string | null;
  ownerMenuUrl: string | null;
  ownerWhatsapp: string | null;
  ownerDietTags: string[];
  ownerHours: Record<string, string> | null;
  ownerPhotos: string[];
};

export function EditProfileForm({ restaurant }: { restaurant: RestaurantForForm }) {
  const [photos, setPhotos] = useState(restaurant.ownerPhotos);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setSaved(false);
    setError(null);
    startTransition(async () => {
      const result = await updateRestaurantProfile(restaurant.id, formData);
      if (result?.error) setError(result.error);
      else setSaved(true);
    });
  }

  function handleRemovePhoto(url: string) {
    setPhotos((p) => p.filter((x) => x !== url));
    startTransition(async () => {
      await removeRestaurantPhoto(restaurant.id, url);
    });
  }

  return (
    <form action={handleSubmit} className="flex flex-col gap-3">
      <textarea
        name="description"
        defaultValue={restaurant.ownerDescription ?? ""}
        placeholder="Short description of your restaurant"
        rows={3}
        maxLength={500}
        className="field resize-none"
      />
      <input name="menuUrl" defaultValue={restaurant.ownerMenuUrl ?? ""} placeholder="Menu link (optional)" className="field" />
      <input name="whatsapp" defaultValue={restaurant.ownerWhatsapp ?? ""} placeholder="WhatsApp number" className="field" />

      <div>
        <p className="text-xs font-semibold text-muted uppercase tracking-wide mb-1.5">Opening hours</p>
        <div className="grid grid-cols-2 gap-2">
          {DAYS.map(([key, label]) => (
            <input
              key={key}
              name={`hours_${key}`}
              defaultValue={restaurant.ownerHours?.[key] ?? ""}
              placeholder={`${label}, e.g. 9am–9pm`}
              className="field text-xs"
            />
          ))}
        </div>
      </div>

      <div>
        <p className="text-xs font-semibold text-muted uppercase tracking-wide mb-1.5">Dietary info you confirm</p>
        <div className="flex flex-wrap gap-3">
          {DIET_TAGS.map((tag) => (
            <label key={tag} className="flex items-center gap-1.5 text-sm">
              <input type="checkbox" name={`diet_${tag}`} defaultChecked={restaurant.ownerDietTags.includes(tag)} />
              {DIET_TAG_LABELS[tag]}
            </label>
          ))}
        </div>
      </div>

      <div>
        <p className="text-xs font-semibold text-muted uppercase tracking-wide mb-1.5">Photos</p>
        {photos.length > 0 && (
          <div className="grid grid-cols-3 gap-1.5 mb-2">
            {photos.map((url) => (
              <div key={url} className="relative aspect-square">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt="" className="w-full h-full object-cover rounded-lg" />
                <button
                  type="button"
                  onClick={() => handleRemovePhoto(url)}
                  className="absolute top-1 right-1 w-5 h-5 rounded-full bg-dark/70 text-white text-xs flex items-center justify-center"
                  aria-label="Remove photo"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
        <input type="file" name="photos" accept="image/*" multiple className="block w-full text-sm" />
      </div>

      {error && <p className="text-xs text-dark font-semibold">{error}</p>}
      {saved && !error && <p className="text-xs text-muted">Saved.</p>}

      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save changes"}
      </Button>
    </form>
  );
}
