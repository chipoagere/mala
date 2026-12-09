import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { getUserById } from "@/lib/queries";
import { AppHeader } from "@/components/nav/app-header";
import { PrivateAccountToggle } from "./private-toggle";
import { DeleteAccountButton } from "./delete-account-button";
import { InviteFriendsLink } from "@/components/invite-friends-link";

export default async function SettingsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  const user = await getUserById(session.user.id);
  if (!user) redirect("/sign-in");

  return (
    <main className="flex-1 flex flex-col">
      <AppHeader title="Settings" />

      <div className="px-4 py-5 flex flex-col gap-6">
        <section className="flex flex-col gap-3">
          <h2 className="text-xs font-semibold text-muted uppercase tracking-wide">Invite</h2>
          <InviteFriendsLink username={user.username} />
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-xs font-semibold text-muted uppercase tracking-wide">Privacy</h2>
          <PrivateAccountToggle initialPrivate={user.isPrivate} />
          <Link href="/settings/blocked" className="text-sm underline">
            Blocked accounts
          </Link>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-xs font-semibold text-muted uppercase tracking-wide">Your data</h2>
          <a href="/api/account/export" className="text-sm underline self-start">
            Download a copy of your data
          </a>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-xs font-semibold text-muted uppercase tracking-wide">About</h2>
          <Link href="/privacy" className="text-sm underline">
            Privacy Policy
          </Link>
          <Link href="/terms" className="text-sm underline">
            Terms of Service
          </Link>
          <Link href="/contact" className="text-sm underline">
            Contact
          </Link>
        </section>

        <section className="flex flex-col gap-3 pt-4 border-t border-dark/10">
          <h2 className="text-xs font-semibold text-muted uppercase tracking-wide">Danger zone</h2>
          <DeleteAccountButton />
        </section>
      </div>
    </main>
  );
}
