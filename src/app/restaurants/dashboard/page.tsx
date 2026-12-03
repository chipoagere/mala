import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getRestaurantForOwner, getRestaurantMetrics, getPaymentsForOwner, getActiveClaimForUser } from "@/lib/restaurant-business";
import { LinkButton } from "@/components/ui/button";
import { PostCard } from "@/components/post-card";
import { ReportButton } from "@/components/report-button";
import { EditProfileForm } from "./edit-profile-form";
import { UpgradePanel } from "./upgrade-panel";

export const metadata = { title: "Restaurant dashboard — Mala" };

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-dark/10 p-3 flex flex-col gap-0.5">
      <span className="text-xl font-semibold">{value}</span>
      <span className="text-xs text-muted">{label}</span>
    </div>
  );
}

export default async function RestaurantDashboardPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in?callbackUrl=/restaurants/dashboard");
  const userId = session.user.id;

  const restaurant = await getRestaurantForOwner(userId);

  if (!restaurant) {
    const pendingClaim = await getActiveClaimForUser(userId);
    return (
      <main className="flex-1 flex flex-col px-4 py-8 max-w-md mx-auto w-full gap-4">
        <h1 className="text-xl font-semibold">Restaurant dashboard</h1>
        {pendingClaim ? (
          <p className="text-sm text-muted">
            Your claim for <strong>{pendingClaim.restaurant.name}</strong> is still being reviewed — we&apos;ll be in
            touch on WhatsApp within 48 hours.
          </p>
        ) : (
          <>
            <p className="text-sm text-muted">You don&apos;t have an approved restaurant yet.</p>
            <LinkButton href="/restaurants/claim">Claim your restaurant</LinkButton>
          </>
        )}
      </main>
    );
  }

  const [metrics7, metrics30, payments] = await Promise.all([
    getRestaurantMetrics(restaurant.id, 7),
    getRestaurantMetrics(restaurant.id, 30),
    getPaymentsForOwner(userId, restaurant.id),
  ]);

  const isFeatured = restaurant.featured && restaurant.featuredUntil && new Date(restaurant.featuredUntil) > new Date();

  return (
    <main className="flex-1 flex flex-col px-4 py-6 max-w-2xl mx-auto w-full gap-8">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-xl font-semibold">{restaurant.name}</h1>
          <Link href={`/restaurant/${restaurant.placeId}`} className="text-sm underline text-muted shrink-0">
            View public page
          </Link>
        </div>
        <p className="text-sm text-muted">{restaurant.address}</p>
        <div className="mt-2">
          {isFeatured ? (
            <span className="pill bg-dark text-white text-xs font-semibold px-3 py-1 inline-block">
              Featured · ends {new Date(restaurant.featuredUntil!).toLocaleDateString()}
            </span>
          ) : (
            <span className="pill bg-cream text-dark text-xs font-semibold px-3 py-1 inline-block">Free tier</span>
          )}
        </div>
      </div>

      <section>
        <h2 className="text-xs font-semibold text-muted uppercase tracking-wide mb-2">Last 7 days</h2>
        <div className="grid grid-cols-3 gap-2 mb-4">
          <Stat label="Profile views" value={metrics7.profileViews} />
          <Stat label="QR scans" value={metrics7.qrScans} />
          <Stat label="New posts" value={metrics7.postCount} />
        </div>
        <h2 className="text-xs font-semibold text-muted uppercase tracking-wide mb-2">Last 30 days</h2>
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Profile views" value={metrics30.profileViews} />
          <Stat label="QR scans" value={metrics30.qrScans} />
          <Stat label="New posts" value={metrics30.postCount} />
        </div>
      </section>

      {!isFeatured && <UpgradePanel restaurantId={restaurant.id} payments={payments} />}

      <section>
        <h2 className="text-xs font-semibold text-muted uppercase tracking-wide mb-2">Edit your profile</h2>
        <EditProfileForm restaurant={restaurant} />
      </section>

      <section>
        <h2 className="text-xs font-semibold text-muted uppercase tracking-wide mb-2">Latest posts about you</h2>
        {metrics30.latestPosts.length === 0 ? (
          <p className="text-sm text-muted">No posts yet.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {metrics30.latestPosts.map((post) => (
              <div key={post.id} className="rounded-xl border border-dark/10 overflow-hidden">
                <PostCard
                  post={{
                    id: post.id,
                    userId: "",
                    rating: post.rating,
                    dishName: post.dishName,
                    caption: post.caption,
                    photos: post.photos,
                    createdAt: post.createdAt,
                    user: post.user,
                  }}
                />
                <div className="px-3 pb-3 -mt-2 flex justify-end">
                  <ReportButton targetType="post" targetId={post.id} label="Report this post" />
                </div>
              </div>
            ))}
          </div>
        )}
        <p className="text-xs text-muted mt-2">
          You can&apos;t edit, hide or delete posts or ratings — report one to send it to Mala for review instead.
        </p>
      </section>
    </main>
  );
}
