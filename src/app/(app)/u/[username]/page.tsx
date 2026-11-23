import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import {
  getUserByUsername,
  getPostsForUser,
  getFollowCounts,
  getRestaurantsForUser,
  getFollowStatus,
  isBlocked,
  getPostCountForUser,
} from "@/lib/queries";
import { getStreak } from "@/lib/streaks";
import { ProfileView } from "@/components/profile-view";

export default async function PublicProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const user = await getUserByUsername(username);
  if (!user) notFound();

  const session = await auth();
  const viewerId = session?.user?.id;
  const isSelf = viewerId === user.id;

  if (viewerId && !isSelf && (await isBlocked(viewerId, user.id))) notFound();

  const followStatus = viewerId && !isSelf ? await getFollowStatus(viewerId, user.id) : "none";
  const canSeeContent = isSelf || !user.isPrivate || followStatus === "accepted";

  const [posts, followCounts, places, streak, postCount] = await Promise.all([
    canSeeContent ? getPostsForUser(user.id, viewerId) : Promise.resolve([]),
    getFollowCounts(user.id),
    canSeeContent ? getRestaurantsForUser(user.id) : Promise.resolve([]),
    getStreak(user.id),
    getPostCountForUser(user.id),
  ]);

  return (
    <ProfileView
      user={user}
      posts={posts}
      postCount={postCount}
      followCounts={followCounts}
      places={places}
      streak={streak}
      isSelf={isSelf}
      isFollowing={followStatus === "accepted"}
      isPending={followStatus === "pending"}
      locked={!canSeeContent}
    />
  );
}
