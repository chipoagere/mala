import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { getListingByOwner } from "@/lib/queries";
import { signOutAction } from "@/lib/actions/auth-actions";
import { Card } from "@/components/ui/card";
import { Button, LinkButton } from "@/components/ui/button";
import { HalalBadge } from "@/components/halal-badge";

const STATUS_LABEL: Record<string, { label: string; color: string }> = {
  pending: { label: "Being vetted", color: "bg-gold/20 text-gold" },
  changes_requested: { label: "Changes requested", color: "bg-spice/20 text-spice" },
  approved: { label: "Live on Mala", color: "bg-green-700/10 text-green-800" },
  rejected: { label: "Not approved", color: "bg-dark/10 text-dark" },
};

export default async function DashboardPage() {
  const session = await getSession();
  if (!session || session.role !== "restaurant") redirect("/partner");

  const listing = await getListingByOwner(session.userId);
  if (!listing) redirect("/partner/register");
  if (listing.status === "pending" || listing.status === "changes_requested") redirect("/partner/pending");

  const status = STATUS_LABEL[listing.status];

  return (
    <main className="flex-1 flex items-center justify-center px-6 py-10">
      <Card className="w-full max-w-md">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="font-extrabold text-xl">{listing.name}</h1>
            <p className="text-sm text-muted">{listing.cuisine} · {listing.area}</p>
          </div>
          <span className={`pill text-xs font-bold px-3 py-1 ${status.color}`}>{status.label}</span>
        </div>

        <div className="mt-4 flex items-center gap-3">
          <HalalBadge halal={listing.halalAnswer} />
          <span className="text-xs text-muted">Plan: {listing.plan}</span>
        </div>

        <div className="mt-4 rounded-2xl bg-cream p-4">
          <p className="text-xs text-muted">Mala Score</p>
          <p className="text-2xl font-extrabold">{listing.malaScore ?? "—"}</p>
          <p className="text-xs text-muted mt-1">Calculated from vetting visits and traveller ratings.</p>
        </div>

        {listing.status === "rejected" && listing.reviewNote && (
          <p className="text-xs bg-dark/5 rounded-xl p-3 mt-3">{listing.reviewNote}</p>
        )}

        <div className="flex gap-2 mt-5">
          <LinkButton href="/partner/dashboard/edit" variant="secondary" className="flex-1">
            Edit listing
          </LinkButton>
          <LinkButton href={`/explore/${listing.id}`} variant="ghost" className="flex-1">
            View public page
          </LinkButton>
        </div>

        <form action={signOutAction} className="mt-3">
          <Button type="submit" variant="ghost" className="w-full">
            Sign out
          </Button>
        </form>
      </Card>
    </main>
  );
}
