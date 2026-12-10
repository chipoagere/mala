import { notFound } from "next/navigation";
import Link from "next/link";
import { requireAdminSession } from "@/lib/admin";
import { getAllUsersForAdmin } from "@/lib/queries";
import { UserAvatar, VerifiedFounderBadge } from "@/components/user-row";
import { timeAgo } from "@/lib/time";
import { AdminToggleButton } from "./admin-toggle-button";

const PAGE_SIZE = 50;

function Badge({ children, tone = "default" }: { children: React.ReactNode; tone?: "default" | "dark" }) {
  return (
    <span
      className={`text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded ${
        tone === "dark" ? "bg-dark text-white" : "bg-cream text-dark"
      }`}
    >
      {children}
    </span>
  );
}

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const adminId = await requireAdminSession();
  if (!adminId) notFound();

  const { q, page: pageParam } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);

  const { users, total } = await getAllUsersForAdmin({ query: q, page, pageSize: PAGE_SIZE });
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <main className="flex-1 flex flex-col max-w-2xl mx-auto w-full px-4 py-8">
      <div className="flex items-center justify-between mb-1">
        <h1 className="text-xl font-semibold">Users</h1>
        <div className="flex items-center gap-4 text-sm">
          <Link href="/admin/restaurants" className="underline text-muted">
            Restaurants
          </Link>
          <Link href="/admin/analytics" className="underline text-muted">
            Analytics
          </Link>
          <Link href="/admin/reports" className="underline text-muted">
            Reports
          </Link>
          <Link href="/admin/broadcast" className="underline text-muted">
            Broadcast
          </Link>
        </div>
      </div>
      <p className="text-sm text-muted mb-4">
        {total} account{total === 1 ? "" : "s"} total.
      </p>

      <form className="mb-4">
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Search by name, username, or email"
          className="field w-full"
        />
      </form>

      <div className="flex flex-col divide-y divide-dark/10 border-t border-dark/10">
        {users.length === 0 ? (
          <p className="text-sm text-muted py-6 text-center">No accounts match that search.</p>
        ) : (
          users.map((u) => (
            <div key={u.id} className="flex items-center gap-3 py-3">
              <Link href={`/u/${u.username}`} className="flex items-center gap-3 flex-1 min-w-0">
                <UserAvatar user={u} size={40} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-semibold text-sm truncate">{u.name}</span>
                    {u.isVerifiedFounder && <VerifiedFounderBadge />}
                    {u.isAdmin && <Badge tone="dark">Admin</Badge>}
                    {u.isDemo && <Badge>Demo</Badge>}
                    {u.isPrivate && <Badge>Private</Badge>}
                  </div>
                  <p className="text-xs text-muted truncate">
                    @{u.username} · {u.email}
                  </p>
                </div>
              </Link>
              <span className="text-xs text-muted shrink-0">joined {timeAgo(u.createdAt)} ago</span>
              {u.id !== adminId && <AdminToggleButton userId={u.id} isAdmin={u.isAdmin} />}
            </div>
          ))
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4 text-sm">
          <Link
            href={`/admin/users?${new URLSearchParams({ ...(q ? { q } : {}), page: String(page - 1) })}`}
            aria-disabled={page <= 1}
            className={`underline ${page <= 1 ? "pointer-events-none text-muted/50" : "text-dark"}`}
          >
            Previous
          </Link>
          <span className="text-muted">
            Page {page} of {totalPages}
          </span>
          <Link
            href={`/admin/users?${new URLSearchParams({ ...(q ? { q } : {}), page: String(page + 1) })}`}
            aria-disabled={page >= totalPages}
            className={`underline ${page >= totalPages ? "pointer-events-none text-muted/50" : "text-dark"}`}
          >
            Next
          </Link>
        </div>
      )}
    </main>
  );
}
