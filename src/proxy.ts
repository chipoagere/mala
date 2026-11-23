import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

const PROTECTED_PREFIXES = ["/map", "/feed", "/profile", "/people", "/notifications", "/new-post", "/settings", "/admin"];

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const isRestaurantPost = /^\/restaurant\/[^/]+\/post$/.test(pathname);
  const needsAuth = PROTECTED_PREFIXES.some((p) => pathname.startsWith(p)) || isRestaurantPost;

  if (needsAuth && !req.auth) {
    const signInUrl = new URL("/sign-in", req.nextUrl.origin);
    signInUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(signInUrl);
  }

  // Signed in but hasn't finished onboarding (username/photo, location,
  // follow a few people, first post) — steer everywhere except onboarding
  // itself there until it's done.
  if (req.auth && !req.auth.user?.onboarded && pathname !== "/onboarding" && needsAuth) {
    return NextResponse.redirect(new URL("/onboarding", req.nextUrl.origin));
  }
});

export const config = {
  matcher: [
    "/map/:path*",
    "/feed/:path*",
    "/profile/:path*",
    "/people/:path*",
    "/notifications/:path*",
    "/new-post/:path*",
    "/settings/:path*",
    "/admin/:path*",
    "/restaurant/:path*/post",
  ],
};
