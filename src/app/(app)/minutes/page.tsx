import { auth } from "@/lib/auth";
import { getMinutesForYou } from "@/lib/queries";
import { MinutesFeed } from "./minutes-feed";

export default async function MinutesPage() {
  const session = await auth();
  const minutes = await getMinutesForYou(session?.user?.id ?? null);

  return (
    <main className="flex-1 flex flex-col bg-black">
      <MinutesFeed minutes={minutes} viewerId={session?.user?.id} />
    </main>
  );
}
