import { notFound } from "next/navigation";
import Link from "next/link";
import { requireAdminSession } from "@/lib/admin";
import { getAnalyticsSummary } from "@/lib/queries";

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-dark/10 p-4 flex flex-col gap-1">
      <span className="text-2xl font-semibold">{value}</span>
      <span className="text-xs text-muted">{label}</span>
    </div>
  );
}

export default async function AdminAnalyticsPage() {
  const adminId = await requireAdminSession();
  if (!adminId) notFound();

  const stats = await getAnalyticsSummary();

  return (
    <main className="flex-1 flex flex-col max-w-2xl mx-auto w-full px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold">Analytics</h1>
        <Link href="/admin/reports" className="text-sm underline text-muted">
          Reports
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Stat label="Total sign-ups" value={stats.totalSignups} />
        <Stat label="Total posts" value={stats.totalPosts} />
        <Stat label="Posts per user (avg)" value={stats.postsPerUser.toFixed(1)} />
        <Stat label="Weekly active users" value={stats.weeklyActiveUsers} />
        <Stat label="Streaks currently kept" value={stats.streaksKept} />
      </div>
    </main>
  );
}
