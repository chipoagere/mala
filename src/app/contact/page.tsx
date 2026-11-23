import Link from "next/link";
import { DraftBanner } from "@/components/draft-banner";

export default function ContactPage() {
  return (
    <main className="flex-1 max-w-2xl w-full mx-auto px-6 py-10 text-sm leading-relaxed">
      <Link href="/settings" className="text-muted font-semibold">
        ← back
      </Link>
      <h1 className="text-2xl font-semibold mt-4 mb-4">Contact</h1>
      <DraftBanner />

      <p className="mb-4">
        For support, a safety concern, or a legal request, email{" "}
        <a href="mailto:hello@example.com" className="underline">
          hello@example.com
        </a>{" "}
        (placeholder — set your real support address before launch).
      </p>
      <p>You can also report a specific user, post or comment directly from its page.</p>
    </main>
  );
}
