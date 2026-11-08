import { notFound } from "next/navigation";
import { getRestaurantById } from "@/lib/queries";
import { VisitForm } from "./visit-form";

export default async function VisitPage({ params }: PageProps<"/staff/listings/[id]/visit">) {
  const { id } = await params;
  const listing = await getRestaurantById(id);
  if (!listing) notFound();

  return (
    <main className="max-w-xl mx-auto px-5 py-8">
      <VisitForm restaurantId={id} restaurantName={listing.name} />
    </main>
  );
}
