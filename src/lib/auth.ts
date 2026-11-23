import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  pages: { signIn: "/sign-in" },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const email = String(credentials?.email || "")
          .trim()
          .toLowerCase();
        const password = String(credentials?.password || "");
        if (!email || !password) return null;

        const db = getDb();
        const user = await db.query.users.findFirst({ where: eq(users.email, email) });
        if (!user) return null;

        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid) return null;

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          username: user.username,
          image: user.image,
          onboarded: !!user.onboardingCompletedAt,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger }) {
      if (user) {
        token.id = user.id;
        token.username = user.username;
        token.onboarded = user.onboarded;
      }
      // Self-heals sessions issued before the onboarding flag existed (or
      // any other reason it reads stale-false): re-check the DB instead of
      // trusting a `false` we can no longer tell apart from "never set".
      // Without this, a token stuck at onboarded:false but a DB row that's
      // actually onboarded causes an infinite middleware/page redirect loop
      // between /map and /onboarding.
      const needsOnboardRecheck = (trigger === "update" || !token.onboarded) && token.id;
      if (needsOnboardRecheck) {
        const db = getDb();
        const fresh = await db.query.users.findFirst({ where: eq(users.id, token.id as string) });
        if (fresh) {
          token.username = fresh.username;
          token.name = fresh.name;
          token.picture = fresh.image;
          token.onboarded = !!fresh.onboardingCompletedAt;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.username = token.username as string;
        session.user.onboarded = !!token.onboarded;
      }
      return session;
    },
  },
});
