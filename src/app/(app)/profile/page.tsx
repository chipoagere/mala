import { redirect } from "next/navigation";
import { auth, signOut } from "@/lib/auth";
import { getUserById, getPostsForUser, getFollowCounts, getRestaurantsForUser, getSavedRestaurantsForUser } from "@/lib/queries";
import { getStreak } from "@/lib/streaks";
import { ProfileView } from "@/components/profile-view";

export default async function ProfilePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  const [user, posts, followCounts, places, streak, savedPlaces] = await Promise.all([
    getUserById(session.user.id),
    getPostsForUser(session.user.id, session.user.id),
    getFollowCounts(session.user.id),
    getRestaurantsForUser(session.user.id),
    getStreak(session.user.id),
    getSavedRestaurantsForUser(session.user.id),
  ]);

  if (!user) redirect("/sign-in");

  return (
    <ProfileView
      user={user}
      posts={posts}
      followCounts={followCounts}
      places={places}
      streak={streak}
      isSelf
      savedPlaces={savedPlaces}
      onSignOut={async () => {
        "use server";
        await signOut({ redirectTo: "/" });
      }}
    />
  );
}
