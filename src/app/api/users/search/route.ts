import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { searchUsers, getFollowingSet } from "@/lib/queries";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q") || "";
  if (q.trim().length < 2) return NextResponse.json({ users: [] });

  const session = await auth();
  try {
    const matches = await searchUsers(q, session?.user?.id, 20);
    const following = session?.user?.id
      ? await getFollowingSet(session.user.id, matches.map((u) => u.id))
      : new Set<string>();

    return NextResponse.json({
      users: matches.map((u) => ({
        id: u.id,
        name: u.name,
        username: u.username,
        image: u.image,
        isFollowing: following.has(u.id),
      })),
    });
  } catch {
    return NextResponse.json({ users: [] });
  }
}
