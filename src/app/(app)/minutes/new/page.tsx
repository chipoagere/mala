import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AppHeader } from "@/components/nav/app-header";
import { MinuteUploadClient } from "./minute-upload-client";

export default async function NewMinutePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  return (
    <main className="flex-1 flex flex-col">
      <AppHeader title="New Minute" />
      <MinuteUploadClient />
    </main>
  );
}
