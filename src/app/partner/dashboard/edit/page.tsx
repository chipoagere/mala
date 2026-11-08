import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { getListingByOwner } from "@/lib/queries";
import { EditForm } from "./edit-form";

export default async function EditPage() {
  const session = await getSession();
  if (!session || session.role !== "restaurant") redirect("/partner");

  const listing = await getListingByOwner(session.userId);
  if (!listing) redirect("/partner/register");

  return (
    <main className="flex-1 flex items-center justify-center px-6 py-10">
      <EditForm listing={listing} />
    </main>
  );
}
