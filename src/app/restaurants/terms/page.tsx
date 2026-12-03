import Link from "next/link";
import { DraftBanner } from "@/components/draft-banner";

export default function RestaurantTermsPage() {
  return (
    <main className="flex-1 max-w-2xl w-full mx-auto px-6 py-10 text-sm leading-relaxed">
      <Link href="/restaurants" className="text-muted font-semibold">
        ← back
      </Link>
      <h1 className="text-2xl font-semibold mt-4 mb-4">Restaurant Partner Terms</h1>
      <DraftBanner />

      <p className="mb-4">
        These terms cover claiming a restaurant listing and the Featured Partner plan. They sit
        alongside, not instead of, Mala&apos;s regular{" "}
        <Link href="/terms" className="underline">
          Terms of Service
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline">
          Privacy Policy
        </Link>
        .
      </p>

      <h2 className="font-semibold mt-6 mb-2">Claiming a listing</h2>
      <p className="mb-4">
        Claiming a restaurant is free. We verify every claim before it goes live — you&apos;ll hear
        back within 48 hours. We may decline or revoke a claim at any time if we can&apos;t verify
        you&apos;re actually connected to the business, or if the information you gave us turns out to
        be false. Only one approved owner per restaurant; a duplicate claim on an already-claimed
        listing goes to manual review rather than being auto-approved or auto-rejected.
      </p>

      <h2 className="font-semibold mt-6 mb-2">What you can and can&apos;t edit</h2>
      <p className="mb-4">
        As the approved owner, you can edit your restaurant&apos;s photos, hours, description, menu
        link, WhatsApp number, and the dietary info you confirm. You cannot edit, hide, or delete a
        user&apos;s post, rating, or comment about your restaurant — if something&apos;s wrong, use
        &quot;Report this post&quot; to send it to Mala for review instead. Information you provide must
        be accurate; Mala may correct or remove anything that isn&apos;t.
      </p>

      <h2 className="font-semibold mt-6 mb-2">Featured Partner — pricing and billing</h2>
      <p className="mb-4">
        Featured is $20/month, billed per 30-day period. There&apos;s no long-term contract — it
        simply doesn&apos;t renew if you don&apos;t submit another payment, and your listing reverts to
        the free tier automatically at the end of the period you&apos;ve paid for. We&apos;ll notify
        you a few days before it lapses.
      </p>

      <h2 className="font-semibold mt-6 mb-2">How payment works</h2>
      <p className="mb-4">
        Payment is currently manual (EcoCash or bank transfer): you send the payment, submit the
        reference in your dashboard, and Mala confirms it — Featured turns on once confirmed, not
        automatically on submission. We don&apos;t store any card or banking credentials; we only
        store the payment reference you give us and whether an admin confirmed it.
      </p>

      <h2 className="font-semibold mt-6 mb-2">Refunds</h2>
      <p className="mb-4">
        Because Featured periods are short (30 days) and low-cost, payments are generally
        non-refundable once confirmed and the period has started. If we made an error — charged you
        twice, or confirmed a payment that was never actually received from you — contact us and
        we&apos;ll put it right.
      </p>

      <h2 className="font-semibold mt-6 mb-2">What Featured does and doesn&apos;t do</h2>
      <p className="mb-4">
        Featured pins your restaurant near the top of map and search results in your area (clearly
        labelled &quot;Featured&quot;, capped and rotated fairly alongside other Featured restaurants
        nearby) and gives you a monthly report of views, QR scans, and posts. It never changes
        ratings, reviews, or the order posts appear in anyone&apos;s feed.
      </p>

      <h2 className="font-semibold mt-6 mb-2">Ending the partnership</h2>
      <p>
        You can stop paying at any time — there&apos;s nothing to cancel. Mala may suspend a
        restaurant&apos;s claimed status or Featured placement for violating these terms, misuse of
        the dashboard, or fraudulent payment references.
      </p>
    </main>
  );
}
