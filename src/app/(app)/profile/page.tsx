import { redirect } from "next/navigation";
import { auth, signOut } from "@/lib/auth";
import {
  getUserById,
  getPostsForUser,
  getFollowCounts,
  getRestaurantsForUser,
  getSavedRestaurantsForUser,
  getEngagementForPosts,
  getTagsForPosts,
} from "@/lib/queries";
import { getStreak } from "@/lib/streaks";
import { ProfileView } from "@/components/profile-view";

export default async function ProfilePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  const [user, rawPosts, followCounts, places, streak, savedPlaces] = await Promise.all([
    getUserById(session.user.id),
    getPostsForUser(session.user.id, session.user.id),
    getFollowCounts(session.user.id),
    getRestaurantsForUser(session.user.id),
    getStreak(session.user.id),
    getSavedRestaurantsForUser(session.user.id),
  ]);

  if (!user) redirect("/sign-in");

  // Text-only posts (no photo) render as a feed-style card on the profile —
  // see ProfileView — which needs like/comment/tag data the grid doesn't.
  const postIds = rawPosts.map((p) => p.id);
  const [engagementMap, tagsMap] = await Promise.all([
    getEngagementForPosts(postIds, session.user.id),
    getTagsForPosts(postIds),
  ]);
  const posts = rawPosts.map((p) => ({ ...p, tags: tagsMap.get(p.id), engagement: engagementMap.get(p.id) }));

  return (
    <ProfileView
      user={user}
      posts={posts}
      followCounts={followCounts}
      places={places}
      streak={streak}
      isSelf
      viewerId={session.user.id}
      savedPlaces={savedPlaces}
      onSignOut={async () => {
        "use server";
        await signOut({ redirectTo: "/" });
      }}
    />
  );
}
