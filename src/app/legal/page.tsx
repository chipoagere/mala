import Link from "next/link";

export default function LegalPage() {
  return (
    <main className="flex-1 max-w-2xl w-full mx-auto px-6 py-10 text-sm leading-relaxed">
      <Link href="/" className="text-muted font-semibold">
        ← back
      </Link>
      <h1 className="text-2xl font-semibold mt-4 mb-4">Privacy &amp; terms</h1>

      <p className="mb-4">
        Mala stores your account details (name, email) using our database provider. Your password is
        never stored directly — only a one-way hash of it.
      </p>
      <p className="mb-4">
        Restaurant names and locations on the map come from OpenStreetMap contributors.
        Anything you post — captions, dish names, ratings, and photos — is stored by us and shown on
        the restaurant&apos;s page and your profile.
      </p>
      <p className="mb-4">
        Following another user lets them see that you follow them; their posts then appear in your
        feed. We don&apos;t sell your data or run ads.
      </p>
      <p>You can delete your own posts at any time from the restaurant page they appear on.</p>
    </main>
  );
}
