import { notFound } from "next/navigation";
import { getRestaurantById } from "@/lib/queries";
import { ReportForm } from "./report-form";

export default async function ReportPage({ params }: PageProps<"/explore/[id]/report">) {
  const { id } = await params;
  const restaurant = await getRestaurantById(id);
  if (!restaurant) notFound();

  return (
    <main className="flex-1 flex items-center justify-center px-6 py-10">
      <ReportForm restaurantId={id} restaurantName={restaurant.name} />
    </main>
  );
}
