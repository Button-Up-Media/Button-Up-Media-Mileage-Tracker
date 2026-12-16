import { json } from "@/lib/http";
import { route } from "@/lib/api";
import { suggest } from "@/lib/geo";

export const POST = route(async ({ body }) => {
  try {
    return json({ items: await suggest(body.q, { session: String(body.session || "").slice(0, 64), near: body.near }) });
  } catch (e) {
    console.error("suggest:", String(e.message || e).slice(0, 160));
    return json({ items: [], error: "Address search is having a moment. Try again." });
  }
});
