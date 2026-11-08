import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { getListingByOwner, getVettingReports } from "@/lib/queries";
import { Card } from "@/components/ui/card";
import { MalaMascot } from "@/components/mascot";
import { LinkButton } from "@/components/ui/button";

export default async function PendingPage() {
  const session = await getSession();
  if (!session || session.role !== "restaurant") redirect("/partner");

  const listing = await getListingByOwner(session.userId);
  if (!listing) redirect("/partner/register");
  if (listing.status === "approved") redirect("/partner/dashboard");

  const reports = await getVettingReports(listing.id);
  const required = listing.vettingVisitsRequired;

  return (
    <main className="flex-1 flex items-center justify-center px-6">
      <Card className="w-full max-w-sm text-center">
        <MalaMascot expression={listing.status === "changes_requested" ? "thinking" : "excited"} size={64} className="mx-auto" />
        <h1 className="font-extrabold text-lg mt-3">{listing.name}</h1>
        <p className="text-sm text-muted mt-1">
          {listing.status === "changes_requested"
            ? "A vetter asked for a few changes before we continue."
            : "We're sending vetters to check you out in person."}
        </p>

        {listing.reviewNote && listing.status === "changes_requested" && (
          <p className="text-xs bg-cream rounded-xl p-3 mt-3 text-left">{listing.reviewNote}</p>
        )}

        <div className="flex items-center justify-center gap-2 my-5">
          {Array.from({ length: required }).map((_, i) => (
            <span
              key={i}
              className={`w-3 h-3 rounded-full ${i < reports.length ? "bg-spice" : "bg-dark/10"}`}
            />
          ))}
        </div>
        <p className="text-xs text-muted">{reports.length} / {required} visits logged</p>

        {listing.status === "changes_requested" && (
          <LinkButton href="/partner/dashboard/edit" variant="primary" className="w-full mt-5">
            Make changes
          </LinkButton>
        )}
      </Card>
    </main>
  );
}
