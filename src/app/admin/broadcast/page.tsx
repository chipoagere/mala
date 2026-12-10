import { notFound } from "next/navigation";
import Link from "next/link";
import { requireAdminSession } from "@/lib/admin";
import { getAllUserContactsForAdmin } from "@/lib/queries";
import { BroadcastForm } from "./broadcast-form";

export default async function AdminBroadcastPage() {
  const adminId = await requireAdminSession();
  if (!adminId) notFound();

  const contacts = await getAllUserContactsForAdmin();

  return (
    <main className="flex-1 flex flex-col max-w-2xl mx-auto w-full px-4 py-8">
      <div className="flex items-center justify-between mb-1">
        <h1 className="text-xl font-semibold">Broadcast</h1>
        <div className="flex items-center gap-4 text-sm">
          <Link href="/admin/users" className="underline text-muted">
            Users
          </Link>
          <Link href="/admin/restaurants" className="underline text-muted">
            Restaurants
          </Link>
          <Link href="/admin/reports" className="underline text-muted">
            Reports
          </Link>
          <Link href="/admin/analytics" className="underline text-muted">
            Analytics
          </Link>
        </div>
      </div>
      <p className="text-sm text-muted mb-6">
        Write a message once, then send it to the {contacts.length} account{contacts.length === 1 ? "" : "s"} on Mala
        in-app, by email, or both — independently, so resending one channel doesn&apos;t repeat the other.
      </p>

      <BroadcastForm recipientCount={contacts.length} />
    </main>
  );
}
