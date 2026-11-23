import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getBlockedUsers } from "@/lib/queries";
import { AppHeader } from "@/components/nav/app-header";
import { UserRow } from "@/components/user-row";
import { UnblockButton } from "./unblock-button";

export default async function BlockedAccountsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  const blocked = await getBlockedUsers(session.user.id);

  return (
    <main className="flex-1 flex flex-col">
      <AppHeader title="Blocked accounts" />
      {blocked.length === 0 ? (
        <p className="text-sm text-muted text-center mt-10 px-6">You haven&apos;t blocked anyone.</p>
      ) : (
        <div className="divide-y divide-dark/10 border-t border-dark/10">
          {blocked.map((u) => (
            <UserRow key={u.id} user={u} right={<UnblockButton targetUserId={u.id} />} />
          ))}
        </div>
      )}
    </main>
  );
}
