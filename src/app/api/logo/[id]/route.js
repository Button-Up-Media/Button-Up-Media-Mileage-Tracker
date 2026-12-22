// A client's logo. Signed-in people only (the front door checks). The address carries the picture's fingerprint,
// so a phone downloads each logo once and never asks again until it changes.
import { loadLogo } from "@/lib/logos";

export const dynamic = "force-dynamic";

export async function GET(req, ctx) {
  const { id } = await ctx.params;
  const logo = await loadLogo(String(id)).catch(() => null);
  if (!logo) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  const current = new URL(req.url).searchParams.get("v") === logo.v;
  return new Response(logo.bytes, {
    headers: {
      "Content-Type": logo.mime,
      "Content-Length": String(logo.bytes.length),
      "Cache-Control": current ? "private, max-age=31536000, immutable" : "private, max-age=60",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
    },
  });
}
