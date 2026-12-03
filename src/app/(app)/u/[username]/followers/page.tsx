import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { getUserByUsername, getFollowersList, getFollowStatus, getFollowingSet, isBlocked } from "@/lib/queries";
import { ConnectionsList } from "../connections-list";

export default async function FollowersPage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const user = await getUserByUsername(username);
  if (!user) notFound();

  const session = await auth();
  const viewerId = session?.user?.id;
  const isSelf = viewerId === user.id;

  if (viewerId && !isSelf && (await isBlocked(viewerId, user.id))) notFound();

  const followStatus = viewerId && !isSelf ? await getFollowStatus(viewerId, user.id) : "none";
  const canSeeList = isSelf || !user.isPrivate || followStatus === "accepted";

  const followers = canSeeList ? await getFollowersList(user.id) : [];
  const followingSet = viewerId && canSeeList ? await getFollowingSet(viewerId, followers.map((u) => u.id)) : new Set<string>();

  return (
    <ConnectionsList
      title={`@${user.username}'s followers`}
      emptyLabel="No followers yet."
      users={followers}
      viewerId={viewerId}
      followingSet={followingSet}
      locked={!canSeeList}
      lockedUsername={user.username}
    />
  );
}
