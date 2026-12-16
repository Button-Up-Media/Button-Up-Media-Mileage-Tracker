// Notifications to phones and computers (Web Push). Each device opts in from the app; the server signs every
// message with its own key pair (from VAPID_* in Vercel, or made once and kept in app_keys).
import webpush from "web-push";
import { sql } from "./db.js";

const SUBJECT = () => process.env.APP_URL || "mailto:juan.h@buttonupmedia.com";
const PER_HOUR = 8;
// Only real push services, so the server never posts to an address someone made up.
const PUSH_HOSTS = /^(fcm\.googleapis\.com|web\.push\.apple\.com|updates\.push\.services\.mozilla\.com|push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)$/i;

let keys = null;
export async function vapid() {
  if (keys) return keys;
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    keys = { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
    return keys;
  }
  let r = await sql`select data from app_keys where name = 'vapid'`;
  if (!r[0]) {
    const k = webpush.generateVAPIDKeys();
    await sql`insert into app_keys (name, data) values ('vapid', ${JSON.stringify(k)}::jsonb) on conflict (name) do nothing`;
    r = await sql`select data from app_keys where name = 'vapid'`;
  }
  keys = { publicKey: r[0].data.publicKey, privateKey: r[0].data.privateKey };
  return keys;
}

export function okEndpoint(url) {
  try {
    const u = new URL(String(url));
    return u.protocol === "https:" && PUSH_HOSTS.test(u.hostname) && String(url).length <= 1000;
  } catch {
    return false;
  }
}

const clip = (s, n) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);
// Tapping a notification only ever opens a page of this app.
const safePath = (u) => (typeof u === "string" && /^\/(?!\/)[\w\-./#?=&%]*$/.test(u) ? u.slice(0, 300) : "/");

// Send to every device this person turned on, or to one device (endpoint) for a test.
// item (optional) keeps the same notification from going out twice in a week.
export async function notify(userId, { title, body = "", url = "/", item = "" }, { endpoint = "", test = false, ttl = 12 * 3600 } = {}) {
  const it = clip(item, 160);
  if (it && !test) {
    const seen = await sql`select 1 from notify_log where user_id = ${userId} and item = ${it} and created_at > now() - interval '7 days' limit 1`;
    if (seen[0]) return { sent: 0, skipped: "already sent" };
  }
  if (!test) {
    const recent = await sql`select count(*)::int as n from notify_log where user_id = ${userId} and item not like 'test:%' and created_at > now() - interval '1 hour'`;
    if (recent[0].n >= PER_HOUR) return { sent: 0, skipped: "too many this hour" };
  }
  const subs = endpoint
    ? await sql`select id, endpoint, p256dh, auth, label from push_subscriptions where user_id = ${userId} and endpoint = ${endpoint}`
    : await sql`select id, endpoint, p256dh, auth, label from push_subscriptions where user_id = ${userId}`;
  if (!subs.length) return { sent: 0, skipped: "no devices" };
  const k = await vapid();
  const msg = { title: clip(title, 120) || "Mileage", body: clip(body, 240), url: safePath(url), tag: it || undefined };
  const payload = JSON.stringify(msg);
  let sent = 0;
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, {
        vapidDetails: { subject: SUBJECT(), publicKey: k.publicKey, privateKey: k.privateKey },
        TTL: ttl,
        urgency: "normal",
      });
      sent++;
      await sql`update push_subscriptions set last_ok_at = now(), fails = 0 where id = ${s.id}`;
    } catch (e) {
      const code = e && e.statusCode;
      if (code === 404 || code === 410) await sql`delete from push_subscriptions where id = ${s.id}`; // the device dropped it
      else await sql`update push_subscriptions set fails = fails + 1 where id = ${s.id}`;
      console.error("push failed:", code || "", String((e && e.body) || (e && e.message) || "").slice(0, 160));
    }
  }));
  await sql`insert into notify_log (user_id, item, title, body, url, sent) values (${userId}, ${test ? "test:" + Date.now() : it}, ${msg.title}, ${msg.body}, ${msg.url}, ${sent})`;
  return sent ? { sent } : { sent: 0, skipped: "no device took it" };
}
