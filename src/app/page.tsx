import Link from "next/link";
import { redirect } from "next/navigation";
import { LinkButton } from "@/components/ui/button";
import { auth } from "@/lib/auth";

const STATS = ["Live from OpenStreetMap", "Free to post", "Starting in Harare"];

const STEPS = [
  {
    step: "1",
    title: "Find a spot",
    body: "A full map of restaurants near you — tap any pin to see what people are saying.",
  },
  {
    step: "2",
    title: "Post what you ate",
    body: "A photo, what you ordered, and a quick Mala rating face. It lands on the restaurant's page and your profile.",
  },
  {
    step: "3",
    title: "Follow your friends",
    body: "See where people you follow have been eating, and keep your own streak alive by going out.",
  },
];

export default async function SplashPage() {
  const session = await auth();
  if (session?.user) redirect("/map");

  return (
    <main className="flex-1 flex flex-col">
      {/* Hero */}
      <section className="px-6 pt-12 pb-10 flex flex-col items-center text-center gap-4 max-w-md mx-auto w-full">
        <span className="wordmark text-4xl">mala</span>
        <h1 className="text-3xl sm:text-4xl font-semibold leading-tight text-dark tracking-tight">
          Eat out, together.
        </h1>
        <p className="text-muted text-sm max-w-sm">
          A live map of restaurants, a feed of what your friends have actually ordered, and a streak
          that keeps you going out. Starting in Harare.
        </p>

        <div className="flex flex-col gap-3 w-full max-w-xs mt-2">
          <LinkButton href="/sign-in" variant="primary">
            Get started
          </LinkButton>
        </div>

        <div className="grid grid-cols-3 gap-3 w-full max-w-md mt-6">
          {STATS.map((stat) => (
            <div
              key={stat}
              className="rounded-xl bg-white border border-dark/10 px-2 py-4 flex items-center justify-center"
            >
              <p className="text-xs font-semibold text-dark">{stat}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="px-6 py-12 bg-white border-t border-dark/10">
        <div className="max-w-2xl mx-auto w-full flex flex-col items-center text-center gap-2 mb-8">
          <h2 className="text-2xl font-semibold tracking-tight">Three steps between you and your next meal.</h2>
        </div>

        <div className="grid sm:grid-cols-3 gap-4 max-w-3xl mx-auto">
          {STEPS.map((s) => (
            <div key={s.step} className="rounded-xl bg-cream border border-dark/10 p-5 flex flex-col gap-2">
              <span className="w-7 h-7 rounded-full bg-dark text-white font-semibold text-sm flex items-center justify-center">
                {s.step}
              </span>
              <h3 className="font-semibold text-lg mt-1">{s.title}</h3>
              <p className="text-sm text-muted">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Streak CTA */}
      <section className="px-6 py-12 bg-dark text-cream">
        <div className="max-w-2xl mx-auto w-full flex flex-col items-center text-center gap-4">
          <h2 className="text-2xl font-semibold tracking-tight">Keep the streak alive.</h2>
          <p className="text-cream/70 max-w-sm text-sm">
            Post somewhere new each week and Mala tracks your streak, with a gentle nudge before it
            breaks.
          </p>
          <LinkButton href="/sign-in" variant="primary" className="mt-2">
            Start your streak
          </LinkButton>
        </div>
      </section>

      {/* Footer */}
      <footer className="px-6 py-8 border-t border-dark/10 mt-auto">
        <div className="max-w-2xl mx-auto w-full flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted">
          <p>&copy; {new Date().getFullYear()} Mala. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <Link href="/legal" className="underline">
              Legal
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
