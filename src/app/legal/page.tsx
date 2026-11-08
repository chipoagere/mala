import Link from "next/link";

export default function LegalPage() {
  return (
    <main className="flex-1 max-w-2xl w-full mx-auto px-6 py-10 text-sm leading-relaxed">
      <Link href="/" className="text-muted font-bold">
        ← back
      </Link>
      <h1 className="text-2xl font-extrabold mt-4 mb-4">Privacy &amp; terms</h1>

      <p className="mb-4">
        Mala stores your account details (name, email) and, if you sign in with Google or similar,
        basic profile info, using our database provider. Guest sessions get a random anonymous ID
        instead of an account.
      </p>
      <p className="mb-4">
        When you chat with Mala, your message and the restaurant shortlist relevant to it are sent
        to Google&apos;s Gemini API to generate a reply. We don&apos;t send your name or account
        details to Gemini.
      </p>
      <p className="mb-4">
        Restaurant search when registering a listing uses OpenStreetMap&apos;s free Nominatim
        service — no account details are sent, just the address text you type.
      </p>
      <p className="mb-4">
        We don&apos;t sell your data or run ads. Listings come from restaurant owners and are only
        shown to travellers after at least three in-person vetting visits by Mala staff. &ldquo;Halal
        friendly&rdquo; is not the same as &ldquo;halal certified&rdquo; — we do our best to check,
        but we can&apos;t guarantee any restaurant&apos;s food safety or certification. Always ask
        the restaurant directly if it matters to you.
      </p>
      <p>User-submitted ratings and reports are moderated by our staff before they affect a listing.</p>
    </main>
  );
}
