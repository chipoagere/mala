"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import type { users as usersTable } from "@/db/schema";
import { Button } from "@/components/ui/button";
import { UserRow } from "@/components/user-row";
import { updateProfile, completeOnboarding } from "@/lib/actions/user-actions";
import { followUser } from "@/lib/actions/follow-actions";

type User = typeof usersTable.$inferSelect;
type Suggestion = { id: string; name: string; username: string; image: string | null };

const STEPS = ["profile", "location", "follow", "post"] as const;
type Step = (typeof STEPS)[number];

export function OnboardingClient({ user, suggestions }: { user: User; suggestions: Suggestion[] }) {
  const [step, setStep] = useState<Step>("profile");
  const router = useRouter();
  const { update } = useSession();

  const index = STEPS.indexOf(step);

  return (
    <main className="flex-1 flex flex-col">
      <div className="px-4 pt-6 pb-2 flex items-center gap-1.5">
        {STEPS.map((s, i) => (
          <div key={s} className={`h-1 flex-1 rounded-full ${i <= index ? "bg-dark" : "bg-dark/10"}`} />
        ))}
      </div>

      {step === "profile" && (
        <ProfileStep user={user} onNext={() => setStep("location")} />
      )}
      {step === "location" && <LocationStep onNext={() => setStep("follow")} />}
      {step === "follow" && <FollowStep suggestions={suggestions} onNext={() => setStep("post")} />}
      {step === "post" && (
        <PostStep
          onFinish={async (goPost) => {
            await completeOnboarding();
            await update();
            router.push(goPost ? "/new-post" : "/map");
          }}
        />
      )}
    </main>
  );
}

function ProfileStep({ user, onNext }: { user: User; onNext: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { update } = useSession();

  return (
    <div className="flex-1 flex flex-col px-6 py-6">
      <h1 className="text-xl font-semibold">Pick a username and photo</h1>
      <p className="text-sm text-muted mt-1">This is how friends will find and recognize you.</p>

      <form
        action={(formData) => {
          setError(null);
          startTransition(async () => {
            const result = await updateProfile(formData);
            if (result?.error) {
              setError(result.error);
              return;
            }
            await update();
            onNext();
          });
        }}
        className="flex flex-col gap-3 mt-6"
      >
        <label className="self-center cursor-pointer">
          {preview || user.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview ?? user.image ?? undefined} alt="" className="w-20 h-20 rounded-full object-cover" />
          ) : (
            <div className="w-20 h-20 rounded-full bg-cream flex items-center justify-center text-xs text-muted font-semibold">
              Add photo
            </div>
          )}
          <input
            type="file"
            name="avatar"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) setPreview(URL.createObjectURL(file));
            }}
          />
        </label>

        <input type="hidden" name="name" value={user.name} />
        <input type="hidden" name="bio" value={user.bio ?? ""} />
        <label className="text-xs font-semibold text-muted uppercase tracking-wide">Username</label>
        <input name="username" defaultValue={user.username} className="field" placeholder="Username" />

        {error && <p className="text-xs text-dark font-semibold underline decoration-dark/30">{error}</p>}

        <Button type="submit" disabled={pending} className="mt-2">
          {pending ? "Saving…" : "Continue"}
        </Button>
      </form>
    </div>
  );
}

function LocationStep({ onNext }: { onNext: () => void }) {
  const [status, setStatus] = useState<"idle" | "asked" | "denied">("idle");

  return (
    <div className="flex-1 flex flex-col px-6 py-6">
      <h1 className="text-xl font-semibold">Find restaurants near you</h1>
      <p className="text-sm text-muted mt-1">
        Mala uses your location only while the app is open, to show restaurants nearby on the map. We never post or
        share your location — posts only ever show the restaurant&apos;s location, never yours.
      </p>

      <div className="flex-1 flex items-center justify-center">
        <div className="w-24 h-24 rounded-full bg-cream flex items-center justify-center text-3xl">📍</div>
      </div>

      {status === "denied" && (
        <p className="text-xs text-muted mb-3">
          No problem — you can still search any city or browse the map manually.
        </p>
      )}

      <div className="flex flex-col gap-2">
        <Button
          type="button"
          onClick={() => {
            setStatus("asked");
            if (!navigator.geolocation) {
              onNext();
              return;
            }
            navigator.geolocation.getCurrentPosition(
              () => onNext(),
              () => {
                setStatus("denied");
                onNext();
              },
              { timeout: 6000 },
            );
          }}
          disabled={status === "asked"}
        >
          {status === "asked" ? "Checking…" : "Allow location"}
        </Button>
        <Button type="button" variant="ghost" onClick={onNext}>
          Not now
        </Button>
      </div>
    </div>
  );
}

function FollowStep({ suggestions, onNext }: { suggestions: Suggestion[]; onNext: () => void }) {
  const [followed, setFollowed] = useState<Set<string>>(new Set());

  return (
    <div className="flex-1 flex flex-col px-6 py-6">
      <h1 className="text-xl font-semibold">Follow a few people</h1>
      <p className="text-sm text-muted mt-1">
        We suggest following 5 to start — you&apos;ll see what they order and where they go.
      </p>

      <div className="flex-1 overflow-y-auto -mx-6 mt-4">
        {suggestions.length === 0 ? (
          <p className="text-sm text-muted text-center px-6 mt-6">
            No suggestions yet — you can find people any time from the search icon.
          </p>
        ) : (
          <div className="divide-y divide-dark/10 border-t border-dark/10">
            {suggestions.map((u) => (
              <UserRow
                key={u.id}
                user={u}
                right={
                  <Button
                    type="button"
                    variant={followed.has(u.id) ? "secondary" : "primary"}
                    onClick={async () => {
                      if (followed.has(u.id)) return;
                      setFollowed((prev) => new Set(prev).add(u.id));
                      await followUser(u.id, u.username);
                    }}
                  >
                    {followed.has(u.id) ? "Following" : "Follow"}
                  </Button>
                }
              />
            ))}
          </div>
        )}
      </div>

      <Button type="button" onClick={onNext} className="mt-4">
        {followed.size > 0 ? `Continue (${followed.size} followed)` : "Continue"}
      </Button>
    </div>
  );
}

function PostStep({ onFinish }: { onFinish: (goPost: boolean) => void }) {
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex-1 flex flex-col px-6 py-6">
      <h1 className="text-xl font-semibold">Make your first post</h1>
      <p className="text-sm text-muted mt-1">Find a restaurant and share what you ordered — it only takes a minute.</p>

      <div className="flex-1 flex items-center justify-center text-5xl">🍽</div>

      <div className="flex flex-col gap-2">
        <Button type="button" disabled={pending} onClick={() => startTransition(() => onFinish(true))}>
          {pending ? "One sec…" : "Find a restaurant"}
        </Button>
        <Button type="button" variant="ghost" disabled={pending} onClick={() => startTransition(() => onFinish(false))}>
          Skip for now
        </Button>
      </div>
    </div>
  );
}
