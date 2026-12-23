import { json } from "@/lib/http";
import { route } from "@/lib/api";
import { searchHint, suggest } from "@/lib/geo";

export const POST = route(async ({ body }) => {
  try {
    const items = await suggest(body.q, { session: String(body.session || "").slice(0, 64), near: body.near });
    return json({ items, hint: searchHint(body.q, items) });
  } catch (e) {
    console.error("suggest:", String(e.message || e).slice(0, 160));
    return json({ items: [], error: "Address search is having a moment. Try again." });
  }
});
