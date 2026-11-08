import Link from "next/link";
import { MalaMascot } from "@/components/mascot";
import { SplashWordmark } from "@/components/splash-wordmark";
import { LinkButton } from "@/components/ui/button";
import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";

export default async function SplashPage() {
  const session = await getSession();
  if (session?.role === "staff") redirect("/staff");
  if (session?.role === "restaurant") redirect("/partner/dashboard");

  return (
    <main className="flex-1 flex flex-col items-center justify-center gap-6 px-6 text-center">
      <MalaMascot expression="excited" size={140} floating />
      <SplashWordmark />
      <p className="text-muted max-w-sm">
        Find food worth the trip. Every spot on Mala is visited and vetted in person before it
        ever shows up here.
      </p>

      <div className="flex flex-col gap-3 w-full max-w-xs mt-4">
        {session ? (
          <LinkButton href="/mood" variant="primary">
            Continue, {session.name}
          </LinkButton>
        ) : (
          <>
            <LinkButton href="/sign-in" variant="primary">
              Sign in
            </LinkButton>
            <LinkButton href="/sign-up" variant="secondary">
              Create an account
            </LinkButton>
          </>
        )}
      </div>

      <Link href="/partner" className="text-sm text-muted underline mt-6">
        Own a restaurant? Get listed on Mala
      </Link>
    </main>
  );
}
