"use client";

import { useState, useTransition } from "react";
import { toggleSaveRestaurant } from "@/lib/actions/engagement-actions";
import { Button } from "@/components/ui/button";

export function SaveRestaurantButton({
  restaurantId,
  placeId,
  initialSaved,
}: {
  restaurantId: string;
  placeId: string;
  initialSaved: boolean;
}) {
  const [saved, setSaved] = useState(initialSaved);
  const [pending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      variant="secondary"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const next = !saved;
          setSaved(next);
          const result = await toggleSaveRestaurant(restaurantId, placeId);
          if (result?.error) setSaved(!next);
        })
      }
    >
      {saved ? "Saved — want to go" : "Save — want to go"}
    </Button>
  );
}
