import Link from "next/link";
import { MalaMascot } from "@/components/mascot";
import { SplashWordmark } from "@/components/splash-wordmark";
import { LinkButton } from "@/components/ui/button";
import { MOODS } from "@/lib/moods";
import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";

const STATS = [
  { value: "100%", label: "Visited in person" },
  { value: "0", label: "Fake listings" },
  { value: "6", label: "Moods to pick from" },
];

const STEPS = [
  {
    step: "1",
    title: "Pick a mood",
    body: "Comfort food? Something spicy? Must be halal? Tell Mala what you're after and how far you'll go.",
  },
  {
    step: "2",
    title: "Explore the map",
    body: "See every matching spot nearby, each one already visited and checked out by our own team.",
  },
  {
    step: "3",
    title: "Go, eat, rate it",
    body: "Head over, enjoy the food, then rate your visit so the next person knows what to expect.",
  },
];

export default async function SplashPage() {
  const session = await getSession();
  if (session?.role === "staff") redirect("/staff");
  if (session?.role === "restaurant") redirect("/partner/dashboard");

  return (
    <main className="flex-1 flex flex-col">
      {/* Hero */}
      <section className="px-6 pt-10 pb-12 flex flex-col items-center text-center gap-5 max-w-2xl mx-auto w-full">
        <SplashWordmark />
        <MalaMascot expression="excited" size={120} floating />

        <h1 className="text-3xl sm:text-4xl font-extrabold leading-tight text-dark">
          Find food worth <span className="text-spice">the trip.</span>
        </h1>
        <p className="text-muted max-w-sm">
          Every spot on Mala is visited and vetted in person before it ever shows up here — no fake
          reviews, no guesswork, just food that&apos;s actually good.
        </p>

        <div className="flex flex-col gap-3 w-full max-w-xs mt-2">
          {session ? (
            <LinkButton href="/mood" variant="primary">
              Continue, {session.name}
            </LinkButton>
          ) : (
            <>
              <LinkButton href="/sign-up" variant="primary">
                Create an account
              </LinkButton>
              <LinkButton href="/sign-in" variant="secondary">
                Sign in
              </LinkButton>
            </>
          )}
        </div>

        <div className="grid grid-cols-3 gap-3 w-full max-w-md mt-6">
          {STATS.map((stat) => (
            <div key={stat.label} className="rounded-2xl bg-white border border-dark/5 shadow-sm px-2 py-4">
              <p className="text-2xl font-extrabold text-spice">{stat.value}</p>
              <p className="text-[11px] text-muted font-semibold uppercase tracking-wide mt-1">
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Pick your mood */}
      <section className="px-6 py-12 bg-white">
        <div className="max-w-2xl mx-auto w-full flex flex-col items-center text-center gap-2 mb-8">
          <h2 className="text-2xl font-extrabold">
            Whatever you&apos;re craving, <span className="text-gold">there&apos;s a mood for it.</span>
          </h2>
          <p className="text-muted max-w-sm">
            Mix and match moods and Mala matches you with vetted spots nearby.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-w-2xl mx-auto">
          {MOODS.map((mood) => (
            <div
              key={mood.id}
              className="rounded-2xl bg-cream border border-dark/5 px-4 py-5 flex flex-col items-center gap-2 text-center"
            >
              <span className="text-2xl">{mood.emoji}</span>
              <span className="text-sm font-bold">{mood.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="px-6 py-12">
        <div className="max-w-2xl mx-auto w-full flex flex-col items-center text-center gap-2 mb-8">
          <h2 className="text-2xl font-extrabold">Three steps between you and your next meal.</h2>
        </div>

        <div className="grid sm:grid-cols-3 gap-4 max-w-3xl mx-auto">
          {STEPS.map((s) => (
            <div key={s.step} className="rounded-3xl bg-white border border-dark/5 shadow-sm p-5 flex flex-col gap-2">
              <span className="w-8 h-8 rounded-full bg-spice text-white font-extrabold text-sm flex items-center justify-center">
                {s.step}
              </span>
              <h3 className="font-extrabold text-lg mt-1">{s.title}</h3>
              <p className="text-sm text-muted">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Partner CTA */}
      <section className="px-6 py-12 bg-dark text-cream">
        <div className="max-w-2xl mx-auto w-full flex flex-col items-center text-center gap-4">
          <MalaMascot expression="crowned" size={88} />
          <h2 className="text-2xl font-extrabold">Own a restaurant? Get discovered.</h2>
          <p className="text-cream/70 max-w-sm">
            Join Mala and get listed in front of people actively looking for a place like yours —
            once our team has visited you in person and vetted the place for themselves.
          </p>
          <LinkButton href="/partner" variant="primary" className="mt-2">
            Get your restaurant on Mala
          </LinkButton>
        </div>
      </section>

      {/* Final CTA */}
      {!session && (
        <section className="px-6 py-12 text-center">
          <div className="max-w-md mx-auto w-full flex flex-col items-center gap-4">
            <h2 className="text-2xl font-extrabold">Ready to find your next favourite spot?</h2>
            <div className="flex flex-col gap-3 w-full max-w-xs">
              <LinkButton href="/sign-up" variant="primary">
                Create an account
              </LinkButton>
              <LinkButton href="/sign-in" variant="secondary">
                Sign in
              </LinkButton>
            </div>
          </div>
        </section>
      )}

      {/* Footer */}
      <footer className="px-6 py-8 border-t border-dark/10 mt-auto">
        <div className="max-w-2xl mx-auto w-full flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted">
          <p>&copy; {new Date().getFullYear()} Mala. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <Link href="/partner" className="underline">
              For restaurants
            </Link>
            <Link href="/legal" className="underline">
              Legal
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
