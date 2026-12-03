import Link from "next/link";
import { auth } from "@/lib/auth";
import { getRestaurantByPlaceId } from "@/lib/restaurant-business";
import { ClaimFlow } from "./claim-flow";

export const metadata = { title: "Claim your restaurant — Mala" };

export default async function ClaimPage({
  searchParams,
}: {
  searchParams: Promise<{ r?: string; src?: string }>;
}) {
  const session = await auth();
  const { r, src } = await searchParams;
  const preselected = r ? await getRestaurantByPlaceId(r) : null;
  const currentHref = `/restaurants/claim${r || src ? `?${new URLSearchParams({ ...(r ? { r } : {}), ...(src ? { src } : {}) })}` : ""}`;

  return (
    <main className="landing flex-1 flex flex-col overflow-x-hidden">
      <div className="px-6 pt-8 pb-4 max-w-md mx-auto w-full">
        <Link href="/restaurants" className="wordmark text-2xl" style={{ color: "var(--landing-red)" }}>
          mala
        </Link>
        <h1 className="font-display text-3xl mt-3" style={{ color: "var(--landing-ink)" }}>
          Claim your restaurant
        </h1>
        <p className="text-sm mt-1" style={{ color: "var(--landing-ink)", opacity: 0.75 }}>
          Nothing goes live until we verify it — usually within 48 hours.
        </p>
      </div>

      <div className="px-6 pb-12 max-w-md mx-auto w-full">
        <ClaimFlow
          isSignedIn={!!session?.user?.id}
          preselected={
            preselected
              ? { placeId: preselected.placeId, name: preselected.name, address: preselected.address, claimStatus: preselected.claimStatus }
              : null
          }
          source={src ?? null}
          currentHref={currentHref}
        />
      </div>
    </main>
  );
}
