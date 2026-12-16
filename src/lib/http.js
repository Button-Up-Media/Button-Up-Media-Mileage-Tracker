import { NextResponse } from "next/server";

export function json(data, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export const fail = (error, status = 400) => json({ error }, status);

// Writes must come from this site's own pages: same Origin, JSON body.
export function rejectCrossSite(req) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  let ok = false;
  try {
    ok = Boolean(origin && host && new URL(origin).host === host);
  } catch {
    ok = false;
  }
  if (!ok) return fail("Blocked", 403);
  if (!String(req.headers.get("content-type") || "").startsWith("application/json")) return fail("Send JSON", 415);
  return null;
}

export async function readJson(req, maxBytes = 40000) {
  const text = await req.text();
  if (text.length > maxBytes) throw new Error("too large");
  return text ? JSON.parse(text) : {};
}

// The public address of the app, for links in emails and Google's sign-in return address.
export function appUrl(req) {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, "");
  if (req) {
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
    const proto = req.headers.get("x-forwarded-proto") || "https";
    if (host) return `${proto}://${host}`;
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return "http://localhost:3000";
}

export function cronAllowed(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return process.env.NODE_ENV !== "production";
  return req.headers.get("authorization") === "Bearer " + secret;
}
