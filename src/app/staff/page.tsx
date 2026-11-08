import Link from "next/link";
import { getPendingListings, getVettingReports } from "@/lib/queries";

export default async function StaffQueuePage() {
  const listings = await getPendingListings();
  const withCounts = await Promise.all(
    listings.map(async (l) => ({ ...l, visitCount: (await getVettingReports(l.id)).length })),
  );

  return (
    <main className="max-w-3xl mx-auto px-5 py-8">
      <h1 className="font-extrabold text-xl mb-1">Pending listings</h1>
      <p className="text-sm text-white/50 mb-6">{withCounts.length} awaiting vetting</p>

      {withCounts.length === 0 && (
        <p className="text-white/40 text-sm">Nothing in the queue right now.</p>
      )}

      <div className="flex flex-col gap-3">
        {withCounts.map((l) => (
          <Link
            key={l.id}
            href={`/staff/listings/${l.id}`}
            className="flex items-center justify-between bg-white/5 hover:bg-white/10 rounded-2xl px-4 py-3"
          >
            <div>
              <p className="font-bold text-sm">{l.name}</p>
              <p className="text-xs text-white/50">
                {l.area} · {l.status === "changes_requested" ? "changes requested" : "pending"}
              </p>
            </div>
            <div className="flex items-center gap-1">
              {Array.from({ length: l.vettingVisitsRequired }).map((_, i) => (
                <span
                  key={i}
                  className={`w-2.5 h-2.5 rounded-full ${i < l.visitCount ? "bg-gold" : "bg-white/15"}`}
                />
              ))}
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
