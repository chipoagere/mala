import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getFeedForUser, getTrendingNearby } from "@/lib/queries";
import { AppHeader } from "@/components/nav/app-header";
import { FeedTabs } from "./feed-tabs";

export default async function FeedPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  const { tab } = await searchParams;
  const active = tab === "trending" ? "trending" : "following";

  const posts =
    active === "trending" ? await getTrendingNearby(20, session.user.id) : await getFeedForUser(session.user.id);

  return (
    <main className="flex-1 flex flex-col">
      <AppHeader />
      <FeedTabs active={active} posts={posts} />
    </main>
  );
}
