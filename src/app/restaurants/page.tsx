import Link from "next/link";
import { LinkButton } from "@/components/ui/button";
import { getRestaurantsLandingStats } from "@/lib/restaurant-business";

export const metadata = { title: "For restaurants — Mala" };

function StatPill({ value, label }: { value: number; label: string }) {
  return (
    <div
      className="rounded-xl bg-white px-3 py-4 flex flex-col items-center justify-center text-center shadow-sm"
      style={{ border: "1px solid rgba(42,23,8,0.1)" }}
    >
      <span className="font-display text-2xl" style={{ color: "var(--landing-red)" }}>
        {value.toLocaleString()}
      </span>
      <span className="text-xs" style={{ color: "var(--landing-ink)", opacity: 0.7 }}>
        {label}
      </span>
    </div>
  );
}

export default async function RestaurantsLandingPage() {
  const stats = await getRestaurantsLandingStats();
  const showStats = stats.totalUsers !== null || stats.postsThisWeek !== null;

  return (
    <main className="landing flex-1 flex flex-col overflow-x-hidden">
      <section className="px-6 pt-10 pb-10 flex flex-col items-center text-center gap-4 max-w-2xl mx-auto w-full">
        <Link href="/" className="wordmark text-3xl" style={{ color: "var(--landing-red)" }}>
          mala
        </Link>
        <h1 className="font-display text-[2.25rem] leading-[0.98] sm:text-5xl" style={{ color: "var(--landing-ink)" }}>
          Get discovered by people on Mala.
        </h1>
        <p className="max-w-md text-sm sm:text-base" style={{ color: "var(--landing-ink)", opacity: 0.75 }}>
          Mala is a social food app — a live map of restaurants, a feed of what people are actually
          ordering, and short video posts called Mala Minutes. Every post about your restaurant links
          straight back to your page.
        </p>

        {showStats && (
          <div className="grid grid-cols-2 gap-3 w-full max-w-xs mt-2">
            {stats.totalUsers !== null && <StatPill value={stats.totalUsers} label="people on Mala" />}
            {stats.postsThisWeek !== null && <StatPill value={stats.postsThisWeek} label="posts this week" />}
          </div>
        )}

        <LinkButton
          href="/restaurants/claim"
          variant="primary"
          className="mt-3 !bg-[var(--landing-red)] hover:!bg-[var(--landing-orange-dark)] !rounded-full !py-3 !text-base !px-8"
        >
          Claim your restaurant
        </LinkButton>
      </section>

      <section className="px-6 py-12 bg-white">
        <div className="max-w-3xl mx-auto w-full grid sm:grid-cols-2 gap-4">
          <div className="rounded-2xl p-6 flex flex-col gap-3" style={{ background: "var(--landing-cream)" }}>
            <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--landing-ink)", opacity: 0.6 }}>
              Free
            </span>
            <span className="font-display text-2xl" style={{ color: "var(--landing-ink)" }}>
              $0
            </span>
            <ul className="text-sm flex flex-col gap-2" style={{ color: "var(--landing-ink)", opacity: 0.85 }}>
              <li>Listing on the Mala map</li>
              <li>Your own restaurant page</li>
              <li>QR table cards that link to your page</li>
              <li>People can post about you</li>
            </ul>
            <LinkButton href="/restaurants/claim" variant="secondary" className="mt-2">
              Claim for free
            </LinkButton>
          </div>

          <div
            className="rounded-2xl p-6 flex flex-col gap-3 text-white"
            style={{ background: "var(--landing-red)" }}
          >
            <span className="text-xs font-semibold uppercase tracking-wide opacity-80">Featured Partner</span>
            <span className="font-display text-2xl">
              $20<span className="text-base align-top">/month</span>
            </span>
            <ul className="text-sm flex flex-col gap-2 opacity-95">
              <li>Pinned at the top of the map and search in your area</li>
              <li>A visible &quot;Featured&quot; badge on your listing</li>
              <li>Weekly feature on Mala&apos;s Instagram</li>
              <li>Monthly report: views, QR scans and posts</li>
            </ul>
            <LinkButton
              href="/restaurants/claim"
              variant="secondary"
              className="mt-2 !bg-white !text-[color:var(--landing-red)] hover:!bg-white/90"
            >
              Claim and go Featured
            </LinkButton>
          </div>
        </div>
        <p className="max-w-3xl mx-auto w-full text-xs text-center mt-4" style={{ color: "var(--landing-ink)", opacity: 0.55 }}>
          Featured is billed monthly, cancel any time — no long contracts.
        </p>
      </section>

      <footer className="px-6 py-8 mt-auto bg-white border-t" style={{ borderColor: "rgba(42,23,8,0.08)" }}>
        <div
          className="max-w-2xl mx-auto w-full flex flex-col sm:flex-row items-center justify-between gap-4 text-sm"
          style={{ opacity: 0.7 }}
        >
          <p>&copy; {new Date().getFullYear()} Mala. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <Link href="/" className="underline">
              Mala for eaters
            </Link>
            <Link href="/restaurants/terms" className="underline">
              Partner Terms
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
