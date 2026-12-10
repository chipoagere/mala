import { notFound } from "next/navigation";
import Link from "next/link";
import { requireAdminSession } from "@/lib/admin";
import { getPendingReports, getPendingPlaceSuggestions } from "@/lib/queries";
import { ReportRow } from "./report-row";
import { SuggestionRow } from "./suggestion-row";

export default async function AdminReportsPage() {
  const adminId = await requireAdminSession();
  if (!adminId) notFound();

  const [reports, suggestions] = await Promise.all([getPendingReports(adminId), getPendingPlaceSuggestions(adminId)]);

  return (
    <main className="flex-1 flex flex-col max-w-2xl mx-auto w-full px-4 py-8">
      <div className="flex items-center justify-between mb-1">
        <h1 className="text-xl font-semibold">Reports</h1>
        <div className="flex items-center gap-4 text-sm">
          <Link href="/admin/restaurants" className="underline text-muted">
            Restaurants
          </Link>
          <Link href="/admin/users" className="underline text-muted">
            Users
          </Link>
          <Link href="/admin/analytics" className="underline text-muted">
            Analytics
          </Link>
          <Link href="/admin/broadcast" className="underline text-muted">
            Broadcast
          </Link>
        </div>
      </div>
      <p className="text-sm text-muted mb-6">Review user/post/comment reports and place suggestions.</p>

      <h2 className="text-sm font-semibold text-muted uppercase tracking-wide mb-2">
        Pending reports ({reports.length})
      </h2>
      <div className="flex flex-col gap-2 mb-8">
        {reports.length === 0 ? (
          <p className="text-sm text-muted">Nothing pending.</p>
        ) : (
          reports.map((r) => <ReportRow key={r.id} report={r} />)
        )}
      </div>

      <h2 className="text-sm font-semibold text-muted uppercase tracking-wide mb-2">
        Place suggestions ({suggestions.length})
      </h2>
      <div className="flex flex-col gap-2">
        {suggestions.length === 0 ? (
          <p className="text-sm text-muted">Nothing pending.</p>
        ) : (
          suggestions.map((s) => <SuggestionRow key={s.id} suggestion={s} />)
        )}
      </div>
    </main>
  );
}
