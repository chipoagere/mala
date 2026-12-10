import { notFound } from "next/navigation";
import Link from "next/link";
import { requireAdminSession } from "@/lib/admin";
import {
  getPendingRestaurantClaims,
  getPendingRestaurantPayments,
  getActiveFeaturedRestaurants,
  getRestaurantRevenueThisMonth,
} from "@/lib/restaurant-business";
import { ClaimRow } from "./claim-row";
import { PaymentRow } from "./payment-row";

export default async function AdminRestaurantsPage() {
  const adminId = await requireAdminSession();
  if (!adminId) notFound();

  const [claims, payments, featured, revenueCents] = await Promise.all([
    getPendingRestaurantClaims(adminId),
    getPendingRestaurantPayments(adminId),
    getActiveFeaturedRestaurants(adminId),
    getRestaurantRevenueThisMonth(adminId),
  ]);

  return (
    <main className="flex-1 flex flex-col max-w-2xl mx-auto w-full px-4 py-8">
      <div className="flex items-center justify-between mb-1">
        <h1 className="text-xl font-semibold">Restaurants</h1>
        <div className="flex items-center gap-4 text-sm">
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
      <p className="text-sm text-muted mb-6">
        Revenue this month: <strong className="text-dark">${(revenueCents / 100).toFixed(2)}</strong>
      </p>

      <h2 className="text-sm font-semibold text-muted uppercase tracking-wide mb-2">Pending claims ({claims.length})</h2>
      <div className="flex flex-col gap-2 mb-8">
        {claims.length === 0 ? <p className="text-sm text-muted">Nothing pending.</p> : claims.map((c) => <ClaimRow key={c.id} claim={c} />)}
      </div>

      <h2 className="text-sm font-semibold text-muted uppercase tracking-wide mb-2">
        Payments awaiting confirmation ({payments.length})
      </h2>
      <div className="flex flex-col gap-2 mb-8">
        {payments.length === 0 ? (
          <p className="text-sm text-muted">Nothing pending.</p>
        ) : (
          payments.map((p) => <PaymentRow key={p.id} payment={p} />)
        )}
      </div>

      <h2 className="text-sm font-semibold text-muted uppercase tracking-wide mb-2">Active Featured ({featured.length})</h2>
      <div className="flex flex-col divide-y divide-dark/10 border-t border-dark/10">
        {featured.length === 0 ? (
          <p className="text-sm text-muted py-3">None active.</p>
        ) : (
          featured.map((r) => (
            <div key={r.id} className="flex items-center justify-between py-2.5 text-sm">
              <span>{r.name}</span>
              <span className="text-xs text-muted">ends {r.featuredUntil ? new Date(r.featuredUntil).toLocaleDateString() : "—"}</span>
            </div>
          ))
        )}
      </div>
    </main>
  );
}
