import { after } from "next/server";
import { appUrl, json } from "@/lib/http";
import { route } from "@/lib/api";
import { createTrip } from "@/lib/trips";
import { adminsToNotify } from "@/lib/users";
import { sendMail } from "@/lib/mail";
import { tripEmail } from "@/lib/emails";
import { notify } from "@/lib/push";
import { miles, money, routeTitle } from "@/lib/format";

export const POST = route(async ({ req, user, body }) => {
  const trip = await createTrip(user, body);
  const base = appUrl(req);
  // Tell the admins after the answer goes back, so submitting feels instant.
  after(async () => {
    try {
      const url = `${base}/admin/trips/${trip.id}`;
      const [mailTo, pushTo] = await Promise.all([adminsToNotify("tripEmail"), adminsToNotify("tripPush")]);
      await Promise.all([
        sendMail({ to: mailTo.filter((a) => a.id !== user.id).map((a) => a.email), ...tripEmail({ trip, user, url }) }),
        ...pushTo.filter((a) => a.id !== user.id).map((a) => notify(a.id, {
          title: `${user.name || user.email} logged ${miles(trip.miles)}${trip.source === "estimate" ? " (estimate)" : ""}`,
          body: `${money(trip.amount)} · ${routeTitle(trip.stops)}`,
          url: `/admin/trips/${trip.id}`,
          item: "trip:" + trip.id,
        })),
      ]);
    } catch (e) {
      console.error("trip notify:", e);
    }
  });
  return json({ trip });
});
