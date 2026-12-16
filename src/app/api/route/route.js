// Preview of a trip's miles while someone builds it. The real numbers are worked out again when it's saved.
import { json } from "@/lib/http";
import { route } from "@/lib/api";
import { planRoute } from "@/lib/trips";
import { currentRate } from "@/lib/settings";
import { round2 } from "@/lib/format";

export const POST = route(async ({ user, body }) => {
  const [r, rate] = await Promise.all([planRoute(user, body, { preview: true }), currentRate()]);
  return json({
    legs: r.stops.map((s) => s.miles),
    returnMiles: r.returnMiles,
    total: r.total,
    rate,
    amount: round2(r.total * rate),
    source: r.source,
  });
});
