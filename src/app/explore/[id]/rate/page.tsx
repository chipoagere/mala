import { notFound } from "next/navigation";
import { getRestaurantById } from "@/lib/queries";
import { RateForm } from "./rate-form";

export default async function RatePage({ params }: PageProps<"/explore/[id]/rate">) {
  const { id } = await params;
  const restaurant = await getRestaurantById(id);
  if (!restaurant) notFound();

  return (
    <main className="flex-1 flex items-center justify-center px-6 py-10">
      <RateForm restaurantId={id} restaurantName={restaurant.name} />
    </main>
  );
}
