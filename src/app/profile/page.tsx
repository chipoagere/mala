import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { signOutAction } from "@/lib/actions/auth-actions";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MalaMascot } from "@/components/mascot";

const ROLE_LABEL: Record<string, string> = {
  traveller: "Traveller",
  restaurant: "Restaurant partner",
  staff: "Mala staff",
};

export default async function ProfilePage() {
  const session = await getSession();
  if (!session) redirect("/sign-in");

  return (
    <main className="flex-1 flex items-center justify-center px-6">
      <Card className="w-full max-w-sm text-center">
        <MalaMascot expression="happy" size={64} className="mx-auto" />
        <h1 className="font-extrabold text-lg mt-2">{session.name}</h1>
        <span className="pill inline-block bg-cream text-xs font-bold px-3 py-1 mt-2">
          {ROLE_LABEL[session.role]}
          {session.isGuest ? " · guest" : ""}
        </span>

        <div className="flex flex-col gap-2 mt-6">
          {session.role === "restaurant" && (
            <Link href="/partner/dashboard" className="text-sm font-bold underline">
              Go to restaurant dashboard
            </Link>
          )}
          {session.role === "staff" && (
            <Link href="/staff" className="text-sm font-bold underline">
              Go to staff queue
            </Link>
          )}
          <Link href="/legal" className="text-sm text-muted underline">
            Privacy &amp; terms
          </Link>
        </div>

        <form action={signOutAction} className="mt-6">
          <Button type="submit" variant="secondary" className="w-full">
            Sign out
          </Button>
        </form>
      </Card>
    </main>
  );
}
