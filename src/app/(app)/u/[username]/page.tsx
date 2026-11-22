import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import {
  getUserByUsername,
  getPostsForUser,
  getFollowCounts,
  getRestaurantsForUser,
  isFollowing,
} from "@/lib/queries";
import { getStreak } from "@/lib/streaks";
import { ProfileView } from "@/components/profile-view";

export default async function PublicProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const user = await getUserByUsername(username);
  if (!user) notFound();

  const session = await auth();
  const [posts, followCounts, places, streak, following] = await Promise.all([
    getPostsForUser(user.id),
    getFollowCounts(user.id),
    getRestaurantsForUser(user.id),
    getStreak(user.id),
    session?.user?.id ? isFollowing(session.user.id, user.id) : Promise.resolve(false),
  ]);

  const isSelf = session?.user?.id === user.id;

  return (
    <ProfileView
      user={user}
      posts={posts}
      followCounts={followCounts}
      places={places}
      streak={streak}
      isSelf={isSelf}
      isFollowing={following}
    />
  );
}
