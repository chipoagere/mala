import Link from "next/link";
import { DraftBanner } from "@/components/draft-banner";

export default function CookiesPage() {
  return (
    <main className="flex-1 max-w-2xl w-full mx-auto px-6 py-10 text-sm leading-relaxed">
      <Link href="/settings" className="text-muted font-semibold">
        ← back
      </Link>
      <h1 className="text-2xl font-semibold mt-4 mb-4">Cookie Policy</h1>
      <DraftBanner />

      <p className="mb-4">
        Mala doesn&apos;t run ad trackers or sell data to advertisers, so this list is short — every
        cookie below exists to make the app work, not to track you across other sites.
      </p>

      <h2 className="font-semibold mt-6 mb-2">Strictly necessary</h2>
      <p className="mb-4">
        Signing in sets a session cookie (<code className="text-xs">authjs.session-token</code>) so you
        stay logged in, plus a short-lived CSRF cookie that protects the sign-in form itself. These are
        set by our own server, cleared when you sign out, and never shared with anyone else.
      </p>

      <h2 className="font-semibold mt-6 mb-2">Analytics</h2>
      <p className="mb-4">
        We use Vercel Web Analytics to see aggregate traffic (which pages get visited, roughly how
        many people). It&apos;s cookieless — it doesn&apos;t set any cookie, doesn&apos;t track you
        individually, and doesn&apos;t follow you to other sites.
      </p>

      <h2 className="font-semibold mt-6 mb-2">Your controls</h2>
      <p>
        Clearing your browser&apos;s cookies/site data for Mala will sign you out. See the{" "}
        <Link href="/privacy" className="underline">
          Privacy Policy
        </Link>{" "}
        for what we collect more broadly.
      </p>
    </main>
  );
}
