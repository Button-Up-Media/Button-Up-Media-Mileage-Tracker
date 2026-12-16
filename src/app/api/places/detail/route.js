import { fail, json } from "@/lib/http";
import { route } from "@/lib/api";
import { placeDetails } from "@/lib/geo";

export const POST = route(async ({ body }) => {
  try {
    return json({ place: await placeDetails(String(body.id || ""), { session: String(body.session || "").slice(0, 64) }) });
  } catch (e) {
    console.error("place:", String(e.message || e).slice(0, 160));
    return fail("Couldn't find that address. Try another one.");
  }
});
