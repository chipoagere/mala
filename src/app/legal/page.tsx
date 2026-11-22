import Link from "next/link";

export default function LegalPage() {
  return (
    <main className="flex-1 max-w-2xl w-full mx-auto px-6 py-10 text-sm leading-relaxed">
      <Link href="/" className="text-muted font-bold">
        ← back
      </Link>
      <h1 className="text-2xl font-extrabold mt-4 mb-4">Privacy &amp; terms</h1>

      <p className="mb-4">
        Mala stores your account details (name, email, profile photo) from whichever provider you
        sign in with — Google or Apple — using our database provider. We don&apos;t store passwords.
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
