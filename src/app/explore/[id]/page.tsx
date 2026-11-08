import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getRestaurantById,
  getDishesForRestaurant,
  getRatingsForRestaurant,
  getRatingSummary,
} from "@/lib/queries";
import { HalalBadge } from "@/components/halal-badge";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MalaMascot } from "@/components/mascot";

const RATING_LABELS = ["Nope", "Meh", "Yum", "Wow", "Best ever"];

export default async function RestaurantDetailPage({ params }: PageProps<"/explore/[id]">) {
  const { id } = await params;
  const restaurant = await getRestaurantById(id);
  if (!restaurant || restaurant.status !== "approved") notFound();

  const [dishes, recentRatings, summary] = await Promise.all([
    getDishesForRestaurant(id),
    getRatingsForRestaurant(id),
    getRatingSummary(id),
  ]);

  const directionsHref =
    restaurant.lat != null && restaurant.lng != null
      ? `https://www.google.com/maps/dir/?api=1&destination=${restaurant.lat},${restaurant.lng}`
      : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(restaurant.address)}`;

  return (
    <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-6">
      <Link href="/explore" className="text-sm font-bold text-muted">
        ← back to map
      </Link>

      <div className="mt-4 rounded-3xl overflow-hidden bg-dark/5 h-48 flex items-center justify-center text-4xl">
        {restaurant.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={restaurant.photoUrl} alt={restaurant.name} className="w-full h-full object-cover" />
        ) : (
          "🍽️"
        )}
      </div>

      <div className="flex items-start justify-between mt-4 gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">{restaurant.name}</h1>
          <p className="text-muted text-sm">{restaurant.cuisine} · {restaurant.area}</p>
        </div>
        <HalalBadge halal={restaurant.halalAnswer} />
      </div>

      {restaurant.malaQuote && (
        <Card className="mt-4 flex items-center gap-3">
          <MalaMascot expression="excited" size={40} />
          <p className="text-sm italic">&ldquo;{restaurant.malaQuote}&rdquo;</p>
        </Card>
      )}

      {Number(summary.count) > 0 && (
        <p className="text-sm text-muted mt-3">
          ⭐ {Number(summary.avg).toFixed(1)}/4 average from {summary.count} traveller ratings
        </p>
      )}

      <p className="text-sm mt-3">{restaurant.address}</p>

      <div className="flex gap-2 mt-4">
        <LinkButton href={directionsHref} variant="primary">
          Directions
        </LinkButton>
        <LinkButton href={`/explore/${id}/rate`} variant="secondary">
          Rate my visit
        </LinkButton>
        <LinkButton href={`/explore/${id}/report`} variant="ghost">
          Report
        </LinkButton>
      </div>

      {dishes.length > 0 && (
        <section className="mt-8">
          <h2 className="font-extrabold mb-3">Top dishes</h2>
          <div className="flex flex-col gap-2">
            {dishes.map((d) => (
              <Card key={d.id} className="flex items-center justify-between">
                <div>
                  <p className="font-bold text-sm">
                    {d.name} {d.mustOrder && <span className="text-gold">★ must order</span>}
                  </p>
                  {d.description && <p className="text-xs text-muted">{d.description}</p>}
                </div>
                <span className="text-xs text-muted shrink-0">
                  👍 {d.vetterRecommendCount + d.travellerRecommendCount}
                </span>
              </Card>
            ))}
          </div>
        </section>
      )}

      {recentRatings.length > 0 && (
        <section className="mt-8 mb-10">
          <h2 className="font-extrabold mb-3">What travellers said</h2>
          <div className="flex flex-col gap-2">
            {recentRatings.map((r) => (
              <Card key={r.id}>
                <p className="font-bold text-sm">{RATING_LABELS[r.rating]}</p>
                {r.note && <p className="text-sm text-dark/80 mt-1">{r.note}</p>}
                {r.dishName && <p className="text-xs text-muted mt-1">on {r.dishName}</p>}
              </Card>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
