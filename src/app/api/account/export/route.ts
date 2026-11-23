import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getDb } from "@/db";
import { posts, comments, likes, follows, saves } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const db = getDb();
  const userId = session.user.id;

  const [user, myPosts, myComments, myLikes, myFollowing, myFollowers, mySaves] = await Promise.all([
    db.query.users.findFirst({ where: (u, { eq }) => eq(u.id, userId) }),
    db.query.posts.findMany({ where: eq(posts.userId, userId) }),
    db.query.comments.findMany({ where: eq(comments.userId, userId) }),
    db.query.likes.findMany({ where: eq(likes.userId, userId) }),
    db.query.follows.findMany({ where: eq(follows.followerId, userId) }),
    db.query.follows.findMany({ where: eq(follows.followingId, userId) }),
    db.query.saves.findMany({ where: eq(saves.userId, userId) }),
  ]);

  const data = {
    exportedAt: new Date().toISOString(),
    profile: user ? { name: user.name, email: user.email, username: user.username, bio: user.bio, createdAt: user.createdAt } : null,
    posts: myPosts,
    comments: myComments,
    likes: myLikes,
    following: myFollowing,
    followers: myFollowers,
    saves: mySaves,
  };

  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="mala-data-${userId}.json"`,
    },
  });
}
