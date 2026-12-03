import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LinkButton } from "@/components/ui/button";
import { auth } from "@/lib/auth";

const STATS = ["Live from OpenStreetMap", "Free to post", "Works worldwide"];

const STEPS = [
  {
    step: "1",
    title: "Find a spot",
    body: "A full map of restaurants near you — tap any pin to see what people are saying.",
  },
  {
    step: "2",
    title: "Post what you ate",
    body: "A photo, what you ordered, and a rating out of 5. It lands on the restaurant's page and your profile.",
  },
  {
    step: "3",
    title: "Follow your friends",
    body: "See where people you follow have been eating, and keep your own streak alive by going out.",
  },
];

const MARQUEE_TOP = [
  { src: "/landing/carousel-burgers.jpg", alt: "Friends sharing burgers and drinks outside" },
  { src: "/landing/hero-dinner.jpg", alt: "Friends laughing over pizza and shared plates" },
  { src: "/landing/carousel-mezze.jpg", alt: "A table of mezze, hummus, and shared plates" },
  { src: "/landing/carousel-sportsbar.jpg", alt: "Friends high-fiving over wings at a sports bar" },
];

const MARQUEE_BOTTOM = [
  { src: "/landing/carousel-cafe.jpg", alt: "Old friends laughing over coffee at a street cafe" },
  { src: "/landing/carousel-plantain.jpg", alt: "A couple sharing fried plantain and rice" },
  { src: "/landing/carousel-sportsbar.jpg", alt: "Friends high-fiving over wings at a sports bar" },
  { src: "/landing/carousel-burgers.jpg", alt: "Friends sharing burgers and drinks outside" },
];

function MarqueeRow({
  photos,
  reverse = false,
}: {
  photos: { src: string; alt: string }[];
  reverse?: boolean;
}) {
  // Doubled so the track can translate exactly -50% and loop seamlessly.
  const doubled = [...photos, ...photos];
  return (
    <div className={`landing-marquee-row overflow-hidden ${reverse ? "landing-marquee-row-reverse" : ""}`}>
      <div className="landing-marquee-track flex gap-4 w-max">
        {doubled.map((p, i) => (
          <div
            key={`${p.src}-${i}`}
            className="relative w-44 h-56 sm:w-56 sm:h-72 rounded-2xl overflow-hidden shrink-0 border-4 border-white shadow-lg"
          >
            <Image src={p.src} alt={p.alt} fill sizes="224px" className="object-cover" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default async function SplashPage() {
  const session = await auth();
  if (session?.user) redirect("/map");

  return (
    <main className="landing flex-1 flex flex-col overflow-x-hidden">
      {/* Hero */}
      <section className="px-6 pt-10 pb-12 flex flex-col items-center text-center gap-5 max-w-3xl mx-auto w-full">
        <span className="wordmark text-4xl" style={{ color: "var(--landing-red)" }}>
          mala
        </span>
        <h1 className="font-display text-[2.75rem] leading-[0.95] sm:text-7xl" style={{ color: "var(--landing-ink)" }}>
          Eat out,
          <br />
          <span style={{ color: "var(--landing-orange)" }}>together.</span>
        </h1>
        <p className="max-w-sm text-sm sm:text-base" style={{ color: "var(--landing-ink)", opacity: 0.75 }}>
          A live map of restaurants anywhere in the world, a feed of what your friends have actually
          ordered, and a streak that keeps you going out.
        </p>

        <div className="relative w-56 h-56 sm:w-72 sm:h-72 mt-2 mb-2">
          <div
            className="absolute inset-0 rounded-[2rem] rotate-3"
            style={{ background: "var(--landing-orange)" }}
          />
          <div className="absolute inset-0 rounded-[2rem] overflow-hidden -rotate-3 border-4 border-white shadow-xl">
            <Image
              src="/landing/hero-dinner.jpg"
              alt="Friends laughing over pizza and shared plates"
              fill
              sizes="(min-width: 640px) 288px, 224px"
              className="object-cover"
              priority
            />
          </div>
        </div>

        <div className="flex flex-col gap-3 w-full max-w-xs mt-1">
          <LinkButton
            href="/sign-in"
            variant="primary"
            className="!bg-[var(--landing-red)] hover:!bg-[var(--landing-orange-dark)] !rounded-full !py-3 !text-base"
          >
            Get started
          </LinkButton>
          <LinkButton
            href="/restaurants"
            variant="secondary"
            className="!bg-white !text-[color:var(--landing-ink)] hover:!bg-white/80 !rounded-full !py-3 !text-base !border !border-[rgba(42,23,8,0.15)]"
          >
            For restaurants
          </LinkButton>
        </div>

        <div className="grid grid-cols-3 gap-3 w-full max-w-md mt-6">
          {STATS.map((stat) => (
            <div
              key={stat}
              className="rounded-xl bg-white px-2 py-4 flex items-center justify-center shadow-sm"
              style={{ border: "1px solid rgba(42,23,8,0.1)" }}
            >
              <p className="text-xs font-semibold" style={{ color: "var(--landing-ink)" }}>
                {stat}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Rotating photo marquee */}
      <section className="py-10 flex flex-col gap-4" style={{ background: "var(--landing-orange)" }}>
        <MarqueeRow photos={MARQUEE_TOP} />
        <MarqueeRow photos={MARQUEE_BOTTOM} reverse />
      </section>

      {/* How it works */}
      <section className="px-6 py-14 bg-white">
        <div className="max-w-2xl mx-auto w-full flex flex-col items-center text-center gap-2 mb-8">
          <h2 className="font-display text-3xl sm:text-4xl" style={{ color: "var(--landing-ink)" }}>
            Three steps between you and your next meal.
          </h2>
        </div>

        <div className="grid sm:grid-cols-3 gap-4 max-w-3xl mx-auto">
          {STEPS.map((s) => (
            <div
              key={s.step}
              className="rounded-2xl p-5 flex flex-col gap-2"
              style={{ background: "var(--landing-cream)" }}
            >
              <span
                className="w-8 h-8 rounded-full text-white font-display text-base flex items-center justify-center"
                style={{ background: "var(--landing-red)" }}
              >
                {s.step}
              </span>
              <h3 className="font-semibold text-lg mt-1">{s.title}</h3>
              <p className="text-sm" style={{ opacity: 0.7 }}>
                {s.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Streak CTA */}
      <section className="px-6 py-14" style={{ background: "var(--landing-ink)" }}>
        <div className="max-w-2xl mx-auto w-full flex flex-col items-center text-center gap-4">
          <h2 className="font-display text-3xl sm:text-4xl" style={{ color: "var(--landing-orange)" }}>
            Keep the streak alive.
          </h2>
          <p className="max-w-sm text-sm" style={{ color: "var(--landing-cream)", opacity: 0.8 }}>
            Post somewhere new each week and Mala tracks your streak, with a gentle nudge before it
            breaks.
          </p>
          <LinkButton
            href="/sign-in"
            variant="primary"
            className="mt-2 !bg-[var(--landing-red)] hover:!bg-[var(--landing-orange-dark)]"
          >
            Start your streak
          </LinkButton>
        </div>
      </section>

      {/* Footer */}
      <footer className="px-6 py-8 mt-auto bg-white">
        <div
          className="max-w-2xl mx-auto w-full flex flex-col sm:flex-row items-center justify-between gap-4 text-sm"
          style={{ opacity: 0.7 }}
        >
          <p>&copy; {new Date().getFullYear()} Mala. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <Link href="/restaurants" className="underline">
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
