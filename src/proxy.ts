import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

const PROTECTED_PREFIXES = ["/map", "/feed", "/profile", "/people", "/notifications", "/new-post"];

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const isRestaurantPost = /^\/restaurant\/[^/]+\/post$/.test(pathname);
  const needsAuth = PROTECTED_PREFIXES.some((p) => pathname.startsWith(p)) || isRestaurantPost;

  if (needsAuth && !req.auth) {
    const signInUrl = new URL("/sign-in", req.nextUrl.origin);
    signInUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(signInUrl);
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
    "/restaurant/:path*/post",
  ],
};
