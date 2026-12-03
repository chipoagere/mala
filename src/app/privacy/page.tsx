import Link from "next/link";
import { DraftBanner } from "@/components/draft-banner";

export default function PrivacyPage() {
  return (
    <main className="flex-1 max-w-2xl w-full mx-auto px-6 py-10 text-sm leading-relaxed">
      <Link href="/settings" className="text-muted font-semibold">
        ← back
      </Link>
      <h1 className="text-2xl font-semibold mt-4 mb-4">Privacy Policy</h1>
      <DraftBanner />

      <h2 className="font-semibold mt-6 mb-2">What we collect</h2>
      <p className="mb-4">
        Your name, email, username, bio and profile photo; the posts, ratings, photos, captions and
        comments you create; who you follow and who follows you; likes, saves and reports you make.
        We never ask for or store your live/background location — the map only uses your device&apos;s
        location while the app is open, to center the map and find restaurants near you, and that
        location is never attached to a post or shown to anyone else.
      </p>

      <h2 className="font-semibold mt-6 mb-2">Photos</h2>
      <p className="mb-4">
        Photos you upload are compressed and stripped of embedded location/EXIF metadata before
        storage, so a photo can&apos;t reveal where or exactly when it was taken.
      </p>

      <h2 className="font-semibold mt-6 mb-2">Restaurant data</h2>
      <p className="mb-4">Restaurant names, addresses and categories come from OpenStreetMap contributors.</p>

      <h2 className="font-semibold mt-6 mb-2">Restaurant owners</h2>
      <p className="mb-4">
        If you claim a restaurant, we also collect your contact name, role, business phone, business
        email, and optional Instagram handle — used only to verify the claim and reach you about it,
        visible only to Mala admins, never shown publicly. If you upgrade to Featured, we store the
        payment reference you submit and whether an admin confirmed it; we never collect or store card
        or bank account numbers. See the{" "}
        <Link href="/restaurants/terms" className="underline">
          Restaurant Partner Terms
        </Link>{" "}
        for how claims and payments work.
      </p>

      <h2 className="font-semibold mt-6 mb-2">Sharing</h2>
      <p className="mb-4">
        We don&apos;t sell your data or run ads. Following someone lets them see your posts (unless
        your account is private); public posts and restaurant pages are visible to anyone.
      </p>

      <h2 className="font-semibold mt-6 mb-2">Your controls</h2>
      <p className="mb-4">
        You can make your account private, block or report anyone, delete any post, download a copy
        of your data, or delete your account entirely — all from Settings.
      </p>

      <h2 className="font-semibold mt-6 mb-2">Cookies</h2>
      <p className="mb-4">
        See the{" "}
        <Link href="/cookies" className="underline">
          Cookie Policy
        </Link>{" "}
        for the short list of cookies Mala sets.
      </p>

      <h2 className="font-semibold mt-6 mb-2">Contact</h2>
      <p>
        Questions about this policy — see the{" "}
        <Link href="/contact" className="underline">
          Contact
        </Link>{" "}
        page.
      </p>
    </main>
  );
}
