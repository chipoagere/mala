"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { LinkButton, Button } from "@/components/ui/button";
import { LocationSearch } from "@/components/map/location-search";
import { submitRestaurantClaim } from "@/lib/actions/restaurant-actions";

type RestaurantOption = { placeId: string; name: string; address: string; claimStatus: string };

type Step = "search" | "add-new" | "form" | "done";

export function ClaimFlow({
  isSignedIn,
  preselected,
  source,
  currentHref,
}: {
  isSignedIn: boolean;
  preselected: RestaurantOption | null;
  source: string | null;
  currentHref: string;
}) {
  const [step, setStep] = useState<Step>(preselected ? "form" : "search");
  const [selected, setSelected] = useState<RestaurantOption | null>(preselected);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<RestaurantOption[]>([]);
  const [searching, setSearching] = useState(false);
  const [newPlace, setNewPlace] = useState<{ name: string; address: string; lat: number; lng: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const trimmedQuery = query.trim();

  useEffect(() => {
    if (trimmedQuery.length < 2) return;
    const timer = setTimeout(() => {
      setSearching(true);
      fetch(`/api/restaurants/claim-search?q=${encodeURIComponent(trimmedQuery)}`)
        .then((res) => res.json())
        .then((data: { restaurants: RestaurantOption[] }) => setResults(data.restaurants || []))
        .catch(() => setResults([]))
        .finally(() => setSearching(false));
    }, 300);
    return () => clearTimeout(timer);
  }, [trimmedQuery]);

  const visibleResults = trimmedQuery.length >= 2 ? results : [];

  if (!isSignedIn) {
    const here = currentHref;
    return (
      <div className="rounded-2xl bg-white p-5 flex flex-col gap-3" style={{ border: "1px solid rgba(42,23,8,0.1)" }}>
        <p className="text-sm" style={{ color: "var(--landing-ink)" }}>
          Sign in or create a free Mala account first — that&apos;s how we&apos;ll verify it&apos;s really you and
          get you into the owner dashboard once approved.
        </p>
        <LinkButton
          href={`/sign-in?callbackUrl=${encodeURIComponent(here)}`}
          variant="primary"
          className="!bg-[var(--landing-red)] hover:!bg-[var(--landing-orange-dark)]"
        >
          Sign in to continue
        </LinkButton>
        <LinkButton href={`/sign-up?callbackUrl=${encodeURIComponent(here)}`} variant="secondary">
          Create an account
        </LinkButton>
      </div>
    );
  }

  if (step === "done") {
    return (
      <div className="rounded-2xl bg-white p-5" style={{ border: "1px solid rgba(42,23,8,0.1)" }}>
        <p className="font-semibold" style={{ color: "var(--landing-ink)" }}>
          Thanks. We&apos;ll verify your restaurant and get back to you within 48 hours on WhatsApp.
        </p>
        <Link href="/restaurants" className="text-sm underline mt-3 inline-block" style={{ color: "var(--landing-red)" }}>
          Back to the overview
        </Link>
      </div>
    );
  }

  if (step === "search") {
    return (
      <div className="flex flex-col gap-3">
        <input
          className="field w-full"
          placeholder="Search your restaurant's name"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {searching && <p className="text-xs" style={{ opacity: 0.6 }}>Searching…</p>}
        {visibleResults.length > 0 && (
          <div className="rounded-xl bg-white overflow-hidden" style={{ border: "1px solid rgba(42,23,8,0.1)" }}>
            {visibleResults.map((r) => (
              <button
                key={r.placeId}
                type="button"
                onClick={() => {
                  setSelected(r);
                  setStep("form");
                }}
                className="block w-full text-left px-4 py-3 border-b last:border-0 hover:bg-cream"
                style={{ borderColor: "rgba(42,23,8,0.08)" }}
              >
                <span className="font-semibold text-sm block" style={{ color: "var(--landing-ink)" }}>
                  {r.name}
                </span>
                <span className="text-xs block" style={{ opacity: 0.6 }}>
                  {r.address}
                  {r.claimStatus === "claimed" && " · already claimed"}
                </span>
              </button>
            ))}
          </div>
        )}
        <button
          type="button"
          onClick={() => setStep("add-new")}
          className="text-sm underline self-start"
          style={{ color: "var(--landing-red)" }}
        >
          Can&apos;t find it? Add my restaurant
        </button>
      </div>
    );
  }

  if (step === "add-new") {
    return (
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const name = (form.elements.namedItem("name") as HTMLInputElement).value.trim();
          if (!name || !newPlace) {
            setError("Enter a name and pick your location below.");
            return;
          }
          setError(null);
          setNewPlace((p) => (p ? { ...p, name } : p));
          setStep("form");
        }}
      >
        <input name="name" placeholder="Restaurant name" className="field w-full" required />
        <LocationSearch
          placeholder="Search your address to drop a pin"
          onSelect={(r) => setNewPlace({ name: "", address: r.label, lat: r.lat, lng: r.lng })}
        />
        {newPlace && (
          <p className="text-xs" style={{ opacity: 0.65 }}>
            Pinned at: {newPlace.address}
          </p>
        )}
        {error && <p className="text-xs font-semibold" style={{ color: "var(--landing-red)" }}>{error}</p>}
        <div className="flex gap-2">
          <Button type="submit" variant="primary" className="!bg-[var(--landing-red)] hover:!bg-[var(--landing-orange-dark)]">
            Continue
          </Button>
          <Button type="button" variant="ghost" onClick={() => setStep("search")}>
            Back
          </Button>
        </div>
      </form>
    );
  }

  // step === "form"
  return (
    <form
      action={(formData) => {
        setError(null);
        startTransition(async () => {
          const result = await submitRestaurantClaim(formData);
          if (result?.error) setError(result.error);
          else setStep("done");
        });
      }}
      className="flex flex-col gap-3"
    >
      <div className="rounded-xl bg-white p-3" style={{ border: "1px solid rgba(42,23,8,0.1)" }}>
        <p className="font-semibold text-sm" style={{ color: "var(--landing-ink)" }}>
          {selected ? selected.name : newPlace?.name}
        </p>
        <p className="text-xs" style={{ opacity: 0.6 }}>
          {selected ? selected.address : newPlace?.address}
        </p>
      </div>

      {selected ? (
        <input type="hidden" name="placeId" value={selected.placeId} />
      ) : (
        newPlace && (
          <>
            <input type="hidden" name="newName" value={newPlace.name} />
            <input type="hidden" name="newAddress" value={newPlace.address} />
            <input type="hidden" name="newLat" value={newPlace.lat} />
            <input type="hidden" name="newLng" value={newPlace.lng} />
          </>
        )
      )}
      {source && <input type="hidden" name="source" value={source} />}

      <input name="contactName" placeholder="Your name" className="field w-full" required />
      <select name="role" className="field w-full" defaultValue="">
        <option value="" disabled>
          Your role
        </option>
        <option value="owner">Owner</option>
        <option value="manager">Manager</option>
        <option value="staff">Staff</option>
      </select>
      <input name="phone" placeholder="Business phone (WhatsApp)" className="field w-full" required />
      <input name="email" type="email" placeholder="Business email" className="field w-full" required />
      <input name="instagram" placeholder="Instagram handle (optional)" className="field w-full" />

      {error && <p className="text-xs font-semibold" style={{ color: "var(--landing-red)" }}>{error}</p>}

      <p className="text-xs" style={{ opacity: 0.6 }}>
        By submitting, you agree to the{" "}
        <Link href="/restaurants/terms" className="underline">
          Restaurant Partner Terms
        </Link>
        .
      </p>

      <Button
        type="submit"
        variant="primary"
        disabled={pending}
        className="!bg-[var(--landing-red)] hover:!bg-[var(--landing-orange-dark)]"
      >
        {pending ? "Submitting…" : "Submit claim"}
      </Button>
      <button
        type="button"
        onClick={() => {
          setSelected(null);
          setNewPlace(null);
          setStep("search");
        }}
        className="text-xs underline self-start"
        style={{ opacity: 0.6 }}
      >
        Start over
      </button>
    </form>
  );
}
