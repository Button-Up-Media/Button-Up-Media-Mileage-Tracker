// This device's notifications: get the public key, turn on, turn off, send a test.
import { fail, json } from "@/lib/http";
import { route } from "@/lib/api";
import { sql } from "@/lib/db";
import { notify, okEndpoint, vapid } from "@/lib/push";

export const POST = route(async ({ user, body }) => {
  const action = String(body.action || "");
  if (action === "key") {
    const k = await vapid();
    const devices = await sql`select label, endpoint from push_subscriptions where user_id = ${user.id} order by created_at`;
    return json({ key: k.publicKey, devices: devices.map((d) => ({ label: d.label, mine: d.endpoint === body.endpoint })) });
  }
  if (action === "subscribe") {
    const s = body.subscription || {};
    if (!okEndpoint(s.endpoint) || typeof s.keys?.p256dh !== "string" || typeof s.keys?.auth !== "string") return fail("That device can't take notifications.");
    const label = String(body.label || "Device").slice(0, 60);
    await sql`insert into push_subscriptions (user_id, endpoint, p256dh, auth, label) values (${user.id}, ${s.endpoint}, ${s.keys.p256dh.slice(0, 200)}, ${s.keys.auth.slice(0, 100)}, ${label})
      on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, label = excluded.label, fails = 0`;
    await sql`update users set setup = setup || '{"notify":"on"}'::jsonb where id = ${user.id}`;
    return json({ ok: true });
  }
  if (action === "unsubscribe") {
    await sql`delete from push_subscriptions where user_id = ${user.id} and endpoint = ${String(body.endpoint || "")}`;
    return json({ ok: true });
  }
  if (action === "test") {
    const r = await notify(user.id, { title: "Mileage is on", body: "This is how shoot reminders will look. Tap to open the app.", url: "/" },
      { endpoint: String(body.endpoint || ""), test: true });
    return r.sent ? json({ ok: true }) : fail("The test didn't reach this device. Turn notifications off and on again.");
  }
  return fail("Unknown action");
});
