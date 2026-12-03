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
  getEngagementForPosts,
  getTagsForPosts,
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

  const [rawPosts, followCounts, places, streak, postCount] = await Promise.all([
    canSeeContent ? getPostsForUser(user.id, viewerId) : Promise.resolve([]),
    getFollowCounts(user.id),
    canSeeContent ? getRestaurantsForUser(user.id) : Promise.resolve([]),
    getStreak(user.id),
    getPostCountForUser(user.id),
  ]);

  // Text-only posts (no photo) render as a feed-style card on the profile —
  // see ProfileView — which needs like/comment/tag data the grid doesn't.
  const postIds = rawPosts.map((p) => p.id);
  const [engagementMap, tagsMap] = await Promise.all([getEngagementForPosts(postIds, viewerId), getTagsForPosts(postIds)]);
  const posts = rawPosts.map((p) => ({ ...p, tags: tagsMap.get(p.id), engagement: engagementMap.get(p.id) }));

  return (
    <ProfileView
      user={user}
      posts={posts}
      postCount={postCount}
      followCounts={followCounts}
      places={places}
      streak={streak}
      isSelf={isSelf}
      viewerId={viewerId}
      isFollowing={followStatus === "accepted"}
      isPending={followStatus === "pending"}
      locked={!canSeeContent}
    />
  );
}
