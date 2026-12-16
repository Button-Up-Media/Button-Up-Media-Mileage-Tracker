// Google Calendar: each employee can connect their work calendar (read-only). Events with "shoot" in the title
// (like "Brewing Buddha shoot") show up on their home screen, and when the shoot is over the app sends a push
// reminding them to log the drive. Tokens are stored encrypted and never leave the server.
import { sql } from "./db.js";
import { decrypt, encrypt, seal } from "./secure.js";
import { notify } from "./push.js";
import { listClients } from "./clients.js";
import { TZ, addDays, todayIn } from "./format.js";

const CID = () => process.env.GOOGLE_CALENDAR_CLIENT_ID || process.env.AUTH_GOOGLE_ID || "";
const CSECRET = () => process.env.GOOGLE_CALENDAR_CLIENT_SECRET || process.env.AUTH_GOOGLE_SECRET || "";
export const calendarReady = () => Boolean(CID() && CSECRET());
const SCOPE = "openid email https://www.googleapis.com/auth/calendar.events.readonly";
const CB = "/api/calendar/callback";

export function etHour(d = new Date()) {
  return Number(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", hourCycle: "h23" }).format(d));
}

export function connectUrl(base, userId, back = "me") {
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.searchParams.set("client_id", CID());
  u.searchParams.set("redirect_uri", base + CB);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("scope", SCOPE);
  u.searchParams.set("access_type", "offline");
  u.searchParams.set("prompt", "consent select_account");
  u.searchParams.set("include_granted_scopes", "true");
  u.searchParams.set("state", seal("calendar", { uid: userId, back: back === "welcome" ? "welcome" : "me" }));
  return u.toString();
}

async function tokenCall(params) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: CID(), client_secret: CSECRET(), ...params }),
    signal: AbortSignal.timeout(8000),
  });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(d.error || "token " + res.status);
    err.code = d.error;
    throw err;
  }
  return d;
}

const idEmail = (idToken) => {
  try {
    return JSON.parse(Buffer.from(String(idToken).split(".")[1], "base64url").toString("utf8")).email || "";
  } catch {
    return "";
  }
};

export async function finishConnect(base, code, userId) {
  const d = await tokenCall({ code, redirect_uri: base + CB, grant_type: "authorization_code" });
  if (!String(d.scope || "").includes("calendar")) throw new Error("Calendar access wasn't allowed. Tick the calendar box on Google's screen.");
  if (!d.refresh_token) throw new Error("Google didn't hand over a lasting key. Try connecting again.");
  const expires = new Date(Date.now() + (Number(d.expires_in) || 3000) * 1000);
  await sql`insert into calendar_connections (user_id, google_email, refresh_token, access_token, access_expires_at, connected_at, last_error)
    values (${userId}, ${idEmail(d.id_token)}, ${encrypt(d.refresh_token)}, ${encrypt(d.access_token)}, ${expires}, now(), null)
    on conflict (user_id) do update set google_email = excluded.google_email, refresh_token = excluded.refresh_token,
      access_token = excluded.access_token, access_expires_at = excluded.access_expires_at, connected_at = now(), last_error = null`;
  await sql`update users set setup = setup || '{"calendar":"connected"}'::jsonb where id = ${userId}`;
}

export async function disconnect(userId) {
  const rows = await sql`delete from calendar_connections where user_id = ${userId} returning refresh_token`;
  await sql`delete from calendar_events where user_id = ${userId} and trip_id is null`;
  const token = decrypt(rows[0]?.refresh_token);
  if (token) {
    fetch("https://oauth2.googleapis.com/revoke?token=" + encodeURIComponent(token), { method: "POST", signal: AbortSignal.timeout(5000) }).catch(() => {});
  }
}

export async function connection(userId) {
  const rows = await sql`select google_email, keyword, connected_at, last_sync_at, last_error from calendar_connections where user_id = ${userId}`;
  return rows[0] || null;
}

async function accessToken(userId) {
  const rows = await sql`select refresh_token, access_token, access_expires_at from calendar_connections where user_id = ${userId}`;
  const c = rows[0];
  if (!c) return null;
  if (c.access_token && new Date(c.access_expires_at) > new Date(Date.now() + 60000)) return decrypt(c.access_token);
  try {
    const d = await tokenCall({ refresh_token: decrypt(c.refresh_token), grant_type: "refresh_token" });
    const expires = new Date(Date.now() + (Number(d.expires_in) || 3000) * 1000);
    await sql`update calendar_connections set access_token = ${encrypt(d.access_token)}, access_expires_at = ${expires} where user_id = ${userId}`;
    return d.access_token;
  } catch (e) {
    if (e.code === "invalid_grant") {
      await sql`update calendar_connections set last_error = 'Google disconnected the calendar. Connect it again.' where user_id = ${userId}`;
      return null;
    }
    throw e;
  }
}

const norm = (s) => String(s || "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();

// "Brewing Buddha shoot" -> the Brewing Buddha client (longest client name found in the title wins), and the
// location if the client has just one, or if the event's location matches one of its addresses.
export function matchClient(title, where, clients) {
  const t = " " + norm(title) + " ", tight = norm(title).replace(/ /g, "");
  let best = null;
  for (const c of clients) {
    const n = norm(c.name).replace(/^the /, "");
    if (n.length < 2) continue;
    if (t.includes(" " + n + " ") || (n.length >= 5 && tight.includes(n.replace(/ /g, "")))) {
      if (!best || n.length > best.n.length) best = { c, n };
    }
  }
  if (!best) return { clientId: null, locationId: null };
  const locs = best.c.locations || [];
  let locationId = locs.length === 1 ? locs[0].id : null;
  const w = norm(where);
  if (w && locs.length > 1) {
    const hit = locs.find((l) => {
      const head = norm(l.address).split(" ").slice(0, 3).join(" ");
      return (head && w.includes(head)) || (l.label && w.includes(norm(l.label)));
    });
    if (hit) locationId = hit.id;
  }
  return { clientId: best.c.id, locationId };
}

const etDay = (iso) => todayIn(TZ, new Date(iso));

// Pull shoots from 3 days back to 2 weeks ahead. Returns how many new shoots were found.
export async function syncCalendar(userId) {
  const conn = await connection(userId);
  if (!conn) return { added: 0 };
  const token = await accessToken(userId);
  if (!token) return { added: 0, error: "disconnected" };
  const keyword = (conn.keyword || "shoot").toLowerCase();
  const u = new URL("https://www.googleapis.com/calendar/v3/calendars/primary/events");
  u.searchParams.set("timeMin", new Date(Date.now() - 3 * 86400000).toISOString());
  u.searchParams.set("timeMax", new Date(Date.now() + 14 * 86400000).toISOString());
  u.searchParams.set("singleEvents", "true");
  u.searchParams.set("orderBy", "startTime");
  u.searchParams.set("maxResults", "250");
  u.searchParams.set("q", keyword);
  u.searchParams.set("fields", "items(id,summary,status,start,end,location)");
  const res = await fetch(u, { headers: { Authorization: "Bearer " + token }, signal: AbortSignal.timeout(8000), cache: "no-store" });
  if (!res.ok) {
    await sql`update calendar_connections set last_error = ${"Google Calendar said " + res.status} where user_id = ${userId}`;
    return { added: 0, error: "google " + res.status };
  }
  const items = ((await res.json()).items || []).filter((e) => e.status !== "cancelled" && String(e.summary || "").toLowerCase().includes(keyword));
  const clients = await listClients();
  let added = 0;
  for (const e of items) {
    const allDay = Boolean(e.start?.date);
    const startsAt = allDay ? null : e.start?.dateTime || null;
    const endsAt = allDay ? null : e.end?.dateTime || null;
    const day = allDay ? e.start.date : startsAt ? etDay(startsAt) : null;
    if (!day) continue;
    const m = matchClient(e.summary, e.location, clients);
    const r = await sql`insert into calendar_events (user_id, event_id, title, starts_at, ends_at, all_day, day, location, client_id, location_id, updated_at)
      values (${userId}, ${e.id}, ${String(e.summary).slice(0, 200)}, ${startsAt}, ${endsAt}, ${allDay}, ${day}, ${String(e.location || "").slice(0, 300)},
        ${m.clientId}, ${m.locationId}, now())
      on conflict (user_id, event_id) do update set title = excluded.title, starts_at = excluded.starts_at, ends_at = excluded.ends_at,
        all_day = excluded.all_day, day = excluded.day, location = excluded.location, client_id = excluded.client_id,
        location_id = excluded.location_id, updated_at = now(),
        reminded_at = case when calendar_events.ends_at is distinct from excluded.ends_at and excluded.ends_at > now() then null else calendar_events.reminded_at end
      returning (xmax = 0) as inserted`;
    if (r[0]?.inserted) added++;
  }
  // Shoots that were moved out of the window or deleted (and never logged) go away.
  const ids = items.map((e) => e.id);
  await sql`delete from calendar_events where user_id = ${userId} and trip_id is null
    and day >= ${addDays(todayIn(TZ), -3)} and not (event_id = any(${ids}::text[]))`;
  await sql`update calendar_connections set last_sync_at = now(), last_error = null where user_id = ${userId}`;
  return { added };
}

// Shoots shown on the home screen: today and the last few days that haven't been logged, then what's coming up.
export async function shootsFor(userId) {
  const today = todayIn(TZ);
  return sql`select e.event_id, e.title, e.day::text as day, e.starts_at, e.ends_at, e.all_day, e.client_id, e.location_id,
      c.name as client_name, c.color as client_color
    from calendar_events e left join clients c on c.id = e.client_id
    where e.user_id = ${userId} and e.trip_id is null and not e.dismissed and e.day between ${addDays(today, -7)} and ${addDays(today, 7)}
    order by e.day, e.starts_at nulls first limit 12`;
}

export async function shootById(userId, eventId) {
  const rows = await sql`select event_id, title, day::text as day, client_id, location_id, trip_id from calendar_events where user_id = ${userId} and event_id = ${eventId}`;
  return rows[0] || null;
}

// After a shoot ends (or 5 PM for all-day shoots), one push to log the drive. Never twice for the same shoot.
export async function sendShootReminders() {
  const today = todayIn(TZ), hour = etHour();
  const due = await sql`select e.user_id, e.event_id, e.title from calendar_events e join users u on u.id = e.user_id
    where e.reminded_at is null and e.trip_id is null and not e.dismissed and u.status = 'active'
      and ((not e.all_day and e.ends_at <= now() and e.ends_at > now() - interval '36 hours')
        or (e.all_day and ((e.day = ${today} and ${hour} >= 17) or e.day = ${addDays(today, -1)})))
    limit 200`;
  let sent = 0;
  for (const e of due) {
    await sql`update calendar_events set reminded_at = now() where user_id = ${e.user_id} and event_id = ${e.event_id}`;
    const r = await notify(e.user_id, {
      title: "Log your drive: " + e.title,
      body: "Tap to add the miles for this shoot while it's fresh.",
      url: "/log?event=" + encodeURIComponent(e.event_id),
      item: "shoot:" + e.event_id,
    });
    sent += r.sent || 0;
  }
  return sent;
}
