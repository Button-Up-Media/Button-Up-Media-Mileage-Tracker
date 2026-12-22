// Front door. Nobody gets a page or an API answer without a session, except the sign-in screens themselves.
// Every page and API call checks again on the server (and against the database), so this is not the only lock.
import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import authConfig from "./auth.config";

const { auth } = NextAuth(authConfig);
const dev = process.env.NODE_ENV === "development";

const OPEN_PAGES = new Set(["/login", "/signup", "/forgot", "/reset", "/verify", "/calendar-connected"]);
// Cron jobs check CRON_SECRET; the calendar return address checks its own signed state.
const OPEN_API = ["/api/auth/", "/api/cron/", "/api/calendar/callback"];

function policy(nonce) {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self'",
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://accounts.google.com",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const open = OPEN_PAGES.has(pathname) || OPEN_API.some((p) => pathname.startsWith(p));

  if (!req.auth && !open) {
    // The calendar "Connect" link is opened like a page, so it gets the sign-in screen rather than a line of code.
    if (pathname.startsWith("/api/") && pathname !== "/api/calendar/connect") {
      return NextResponse.json({ error: "Sign in first" }, { status: 401, headers: { "Cache-Control": "no-store" } });
    }
    return NextResponse.redirect(new URL("/login", req.nextUrl));
  }

  if (pathname.startsWith("/api/")) return NextResponse.next();

  // Pages get a fresh nonce so only our own scripts can run.
  const nonce = btoa(crypto.randomUUID());
  const csp = policy(nonce);
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", csp);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set("Content-Security-Policy", csp);
  res.headers.set("Cache-Control", "private, no-store");
  return res;
});

export const config = {
  // Icons, the app manifest and the service worker hold nothing private; phones fetch them without a session.
  matcher: ["/((?!_next/static|_next/image|icons/|favicon.ico|robots.txt|manifest.webmanifest|sw.js).*)"],
};
