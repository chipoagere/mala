import { notFound } from "next/navigation";
import Link from "next/link";
import { requireAdminSession } from "@/lib/admin";
import { getAnalyticsSummary, getLiveAdminStats } from "@/lib/queries";
import { getRestaurantsClaimedCount, getFeaturedActiveCount, getRestaurantRevenueThisMonth } from "@/lib/restaurant-business";
import { LiveStats } from "./live-stats";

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

  const [stats, liveStats, restaurantsClaimed, featuredActive, revenueCents] = await Promise.all([
    getAnalyticsSummary(),
    getLiveAdminStats(),
    getRestaurantsClaimedCount(),
    getFeaturedActiveCount(),
    getRestaurantRevenueThisMonth(adminId),
  ]);

  return (
    <main className="flex-1 flex flex-col max-w-2xl mx-auto w-full px-4 py-8 gap-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Analytics</h1>
        <div className="flex items-center gap-4 text-sm">
          <Link href="/admin/restaurants" className="underline text-muted">
            Restaurants
          </Link>
          <Link href="/admin/users" className="underline text-muted">
            Users
          </Link>
          <Link href="/admin/reports" className="underline text-muted">
            Reports
          </Link>
          <Link href="/admin/broadcast" className="underline text-muted">
            Broadcast
          </Link>
        </div>
      </div>

      <LiveStats initial={liveStats} />

      <div>
        <h2 className="text-xs font-semibold text-muted uppercase tracking-wide mb-2">Restaurants</h2>
        <div className="grid grid-cols-3 gap-3">
          <Stat label="Restaurants claimed" value={restaurantsClaimed} />
          <Stat label="Featured active" value={featuredActive} />
          <Stat label="Revenue this month" value={`$${(revenueCents / 100).toFixed(2)}`} />
        </div>
      </div>

      <div>
        <h2 className="text-xs font-semibold text-muted uppercase tracking-wide mb-2">All-time</h2>
        <div className="grid grid-cols-2 gap-3">
          <Stat label="Posts per user (avg)" value={stats.postsPerUser.toFixed(1)} />
          <Stat label="Weekly active users" value={stats.weeklyActiveUsers} />
          <Stat label="Streaks currently kept" value={stats.streaksKept} />
        </div>
      </div>
    </main>
  );
}
