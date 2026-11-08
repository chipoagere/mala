import { notFound } from "next/navigation";
import Link from "next/link";
import { getRestaurantById, getVettingReports, getListingReportsForRestaurant } from "@/lib/queries";
import { ReviewActions } from "./review-actions";

export default async function StaffListingPage({ params }: PageProps<"/staff/listings/[id]">) {
  const { id } = await params;
  const listing = await getRestaurantById(id);
  if (!listing) notFound();

  const [reports, flags] = await Promise.all([
    getVettingReports(id),
    getListingReportsForRestaurant(id),
  ]);

  const avg = (key: "foodScore" | "cleanlinessScore" | "valueScore") =>
    reports.length ? (reports.reduce((s, r) => s + r[key], 0) / reports.length).toFixed(1) : "—";

  const canApprove = reports.length >= listing.vettingVisitsRequired;

  return (
    <main className="max-w-3xl mx-auto px-5 py-8">
      <Link href="/staff" className="text-xs text-white/50">
        ← queue
      </Link>

      <div className="flex items-start justify-between mt-3">
        <div>
          <h1 className="font-extrabold text-xl">{listing.name}</h1>
          <p className="text-sm text-white/50">
            {listing.cuisine} · {listing.area} · {listing.address}
          </p>
          <p className="text-xs text-white/40 mt-1">WhatsApp: {listing.whatsapp} · Owner: {listing.ownerName}</p>
        </div>
        <Link
          href={`/staff/listings/${id}/visit`}
          className="pill bg-gold text-dark text-xs font-bold px-4 py-2 shrink-0"
        >
          Log a vetting visit
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-3 mt-5">
        <div className="bg-white/5 rounded-2xl p-3 text-center">
          <p className="text-xs text-white/40">Food</p>
          <p className="text-lg font-extrabold">{avg("foodScore")}</p>
        </div>
        <div className="bg-white/5 rounded-2xl p-3 text-center">
          <p className="text-xs text-white/40">Cleanliness</p>
          <p className="text-lg font-extrabold">{avg("cleanlinessScore")}</p>
        </div>
        <div className="bg-white/5 rounded-2xl p-3 text-center">
          <p className="text-xs text-white/40">Value</p>
          <p className="text-lg font-extrabold">{avg("valueScore")}</p>
        </div>
      </div>

      <h2 className="font-bold text-sm mt-6 mb-2 text-white/70">
        Vetting visits ({reports.length}/{listing.vettingVisitsRequired})
      </h2>
      <div className="flex flex-col gap-2">
        {reports.map((r) => (
          <div key={r.id} className="bg-white/5 rounded-2xl p-3 text-sm">
            <div className="flex justify-between">
              <span className="font-bold">{r.vetterCode}</span>
              <span className="text-xs text-white/40">{new Date(r.createdAt).toLocaleDateString()}</span>
            </div>
            <p className="text-xs text-white/60 mt-1">
              food {r.foodScore} · clean {r.cleanlinessScore} · value {r.valueScore} ·{" "}
              {r.wouldSendStranger ? "would send a stranger" : "would NOT send a stranger"}
            </p>
            <p className="text-xs text-white/60 mt-1">
              halal claim: {r.claimsHalal ? "yes" : "no"} · staff could explain:{" "}
              {r.staffCanExplain ? "yes" : "no"}
              {r.halalNotes ? ` — ${r.halalNotes}` : ""}
            </p>
            {r.privateNote && (
              <p className="text-xs text-gold/90 mt-1 italic">private: {r.privateNote}</p>
            )}
          </div>
        ))}
        {reports.length === 0 && <p className="text-xs text-white/40">No visits logged yet.</p>}
      </div>

      {flags.length > 0 && (
        <>
          <h2 className="font-bold text-sm mt-6 mb-2 text-white/70">Traveller reports ({flags.length})</h2>
          <div className="flex flex-col gap-2">
            {flags.map((f) => (
              <div key={f.id} className="bg-spice/10 rounded-2xl p-3 text-sm">
                {f.reason}
              </div>
            ))}
          </div>
        </>
      )}

      <ReviewActions restaurantId={id} canApprove={canApprove} />
    </main>
  );
}
