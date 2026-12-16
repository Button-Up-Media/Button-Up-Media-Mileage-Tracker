import { headers } from "next/headers";

// The app's public address, for links in emails (server components and actions).
export async function baseUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host");
  const proto = h.get("x-forwarded-proto") || (/^(localhost|127\.)/.test(host || "") ? "http" : "https");
  return host ? `${proto}://${host}` : "http://localhost:3000";
}
