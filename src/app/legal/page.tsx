import Link from "next/link";

export default function LegalPage() {
  return (
    <main className="flex-1 max-w-2xl w-full mx-auto px-6 py-10 text-sm leading-relaxed">
      <Link href="/" className="text-muted font-semibold">
        ← back
      </Link>
      <h1 className="text-2xl font-semibold mt-4 mb-4">Legal</h1>
      <div className="flex flex-col gap-2">
        <Link href="/privacy" className="underline">
          Privacy Policy
        </Link>
        <Link href="/terms" className="underline">
          Terms of Service
        </Link>
        <Link href="/cookies" className="underline">
          Cookie Policy
        </Link>
        <Link href="/restaurants/terms" className="underline">
          Restaurant Partner Terms
        </Link>
        <Link href="/contact" className="underline">
          Contact
        </Link>
      </div>
    </main>
  );
}
