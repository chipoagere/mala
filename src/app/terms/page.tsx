import Link from "next/link";
import { DraftBanner } from "@/components/draft-banner";

export default function TermsPage() {
  return (
    <main className="flex-1 max-w-2xl w-full mx-auto px-6 py-10 text-sm leading-relaxed">
      <Link href="/settings" className="text-muted font-semibold">
        ← back
      </Link>
      <h1 className="text-2xl font-semibold mt-4 mb-4">Terms of Service</h1>
      <DraftBanner />

      <h2 className="font-semibold mt-6 mb-2">Eligibility</h2>
      <p className="mb-4">You must be at least 16 years old to create an account.</p>

      <h2 className="font-semibold mt-6 mb-2">Your content</h2>
      <p className="mb-4">
        You own what you post. By posting, you let us display it on Mala (your profile, the
        restaurant&apos;s page, feeds, and shared previews). You can delete any post at any time.
      </p>

      <h2 className="font-semibold mt-6 mb-2">Acceptable use</h2>
      <p className="mb-4">
        No harassment, hate speech, impersonation, spam, or posting content you don&apos;t have the
        right to share. We may remove content or suspend accounts that violate this, based on user
        reports or our own review.
      </p>

      <h2 className="font-semibold mt-6 mb-2">Restaurant data</h2>
      <p className="mb-4">
        Restaurant information comes from OpenStreetMap contributors and may be incomplete or
        inaccurate; let us know via &quot;Something wrong with this listing?&quot; on a restaurant page.
      </p>

      <h2 className="font-semibold mt-6 mb-2">Restaurant accounts</h2>
      <p className="mb-4">
        Claiming a restaurant and the paid Featured plan are governed by the separate{" "}
        <Link href="/restaurants/terms" className="underline">
          Restaurant Partner Terms
        </Link>
        , which cover claim verification, billing, and refunds.
      </p>

      <h2 className="font-semibold mt-6 mb-2">Termination</h2>
      <p>You can delete your account at any time from Settings. We may suspend accounts that violate these terms.</p>
    </main>
  );
}
