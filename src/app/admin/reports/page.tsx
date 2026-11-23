import { redirect, notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getPendingReports, getPendingPlaceSuggestions } from "@/lib/queries";
import { ReportRow } from "./report-row";
import { SuggestionRow } from "./suggestion-row";

export default async function AdminReportsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  const db = getDb();
  const me = await db.query.users.findFirst({ where: eq(users.id, session.user.id) });
  if (!me?.isAdmin) notFound();

  const [reports, suggestions] = await Promise.all([
    getPendingReports(session.user.id),
    getPendingPlaceSuggestions(session.user.id),
  ]);

  return (
    <main className="flex-1 flex flex-col max-w-2xl mx-auto w-full px-4 py-8">
      <h1 className="text-xl font-semibold mb-1">Reports</h1>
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
