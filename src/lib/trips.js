// Trips: where someone drove for work, how far, and what it pays. The server works out the miles itself from
// places it trusts (saved client locations, the person's home, or addresses our own search signed).
import { query, sql } from "./db.js";
import { checkPlace, okPoint, routeMiles } from "./geo.js";
import { locationById } from "./clients.js";
import { currentRate } from "./settings.js";
import { newId } from "./secure.js";
import { TZ, addDays, round1, round2, todayIn } from "./format.js";

export class UserError extends Error {}
const MAX_STOPS = 12;
const text = (s, n) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);

async function resolvePoint(user, p, { start = false, preview = false } = {}) {
  if (!p || typeof p !== "object") throw new UserError("Pick a place for every stop.");
  if (start && p.kind === "home") {
    if (!okPoint({ lat: user.home_lat, lng: user.home_lng })) throw new UserError("Set your home base first (Me tab).");
    return { kind: "home", label: user.home_label || "Home", address: user.home_address, lat: user.home_lat, lng: user.home_lng };
  }
  if (p.kind === "client") {
    const l = await locationById(String(p.locationId || ""));
    if (!l) throw new UserError("That client location doesn't exist anymore. Pick it again.");
    return {
      kind: "client", clientId: l.client_id, clientName: l.client_name, locationId: l.id, label: l.label,
      address: l.address, lat: l.lat, lng: l.lng, ...(start ? {} : { purpose: text(p.purpose, 200) }),
    };
  }
  if (p.kind === "custom") {
    const place = p.place || {};
    if (!checkPlace(place)) throw new UserError("Pick the address from the search list so the miles can be worked out.");
    const purpose = text(p.purpose, 200);
    if (!start && !purpose && !preview) throw new UserError("Say what each custom stop was for (like \"Picked up gear at B&H\").");
    return {
      kind: "custom", label: text(p.label || place.name || place.address.split(",")[0], 80), address: text(place.address, 300),
      lat: place.lat, lng: place.lng, ...(start ? {} : { purpose }),
    };
  }
  throw new UserError("Pick a place for every stop.");
}

// Works out a route: start, the stops in order, and back to the start if it's a round trip.
export async function planRoute(user, input, { preview = false } = {}) {
  const stopsIn = Array.isArray(input?.stops) ? input.stops : [];
  if (!stopsIn.length) throw new UserError("Add where you went.");
  if (stopsIn.length > MAX_STOPS) throw new UserError(`Up to ${MAX_STOPS} stops per trip. Log the rest as a second trip.`);
  const start = await resolvePoint(user, input.start || { kind: "home" }, { start: true });
  const stops = [];
  for (const s of stopsIn) stops.push(await resolvePoint(user, s, { preview }));
  const roundTrip = Boolean(input.roundTrip);
  const points = [start, ...stops, ...(roundTrip ? [start] : [])];
  const r = await routeMiles(points);
  stops.forEach((s, i) => (s.miles = r.miles[i]));
  const returnMiles = roundTrip ? r.miles[r.miles.length - 1] : 0;
  return { start, stops, roundTrip, returnMiles, total: r.total, source: r.source };
}

const COLS = `t.id, t.user_id, t.trip_date::text as trip_date, t.start_point, t.stops, t.round_trip, t.return_miles::float8 as return_miles,
  t.calc_miles::float8 as calc_miles, t.miles::float8 as miles, t.rate::float8 as rate, t.amount::float8 as amount, t.source, t.note,
  t.event_id, t.status, t.payout_id, t.edited_at, t.edit_note, t.created_at, u.name as user_name, u.email as user_email,
  e.name as edited_by_name`;
const FROM = `from trips t join users u on u.id = t.user_id left join users e on e.id = t.edited_by`;

export async function createTrip(user, input) {
  const today = todayIn(TZ);
  const date = String(input?.date || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new UserError("Pick the day of the trip.");
  if (date > addDays(today, 1)) throw new UserError("That date is in the future.");
  if (date < addDays(today, -366)) throw new UserError("That's more than a year ago. Ask an admin to add it.");
  let eventId = input.eventId ? String(input.eventId).slice(0, 300) : null;
  if (eventId) {
    const ev = await sql`select trip_id from calendar_events where user_id = ${user.id} and event_id = ${eventId}`;
    if (!ev[0]) eventId = null;
    else if (ev[0].trip_id) throw new UserError("You already logged this shoot.");
  }
  const r = await planRoute(user, input);
  if (r.total <= 0) throw new UserError("Those places are all the same spot, so there are no miles to log.");
  if (r.total > 1500) throw new UserError("That's over 1,500 miles. Check the stops, or ask an admin to add it.");
  const rate = await currentRate();
  const id = newId();
  const amount = round2(r.total * rate);
  await sql`insert into trips (id, user_id, trip_date, start_point, stops, round_trip, return_miles, calc_miles, miles, rate, amount, source, note, event_id)
    values (${id}, ${user.id}, ${date}, ${JSON.stringify(r.start)}::jsonb, ${JSON.stringify(r.stops)}::jsonb, ${r.roundTrip}, ${r.returnMiles},
      ${r.total}, ${r.total}, ${rate}, ${amount}, ${r.source}, ${text(input.note, 500)}, ${eventId})`;
  if (eventId) await sql`update calendar_events set trip_id = ${id} where user_id = ${user.id} and event_id = ${eventId}`;
  return tripById(id);
}

export async function tripById(id) {
  const rows = await query(`select ${COLS} ${FROM} where t.id = $1`, [String(id || "")]);
  return rows[0] || null;
}

// Filters: userId, status (submitted|paid), clientId, from/to dates. Newest first.
export async function listTrips({ userId = null, status = null, clientId = null, from = null, to = null, limit = 50, offset = 0 } = {}) {
  const where = [], params = [];
  const add = (sqlText, v) => { params.push(v); where.push(sqlText.replace("?", "$" + params.length)); };
  if (userId) add("t.user_id = ?", userId);
  if (status) add("t.status = ?", status);
  if (clientId) add("t.stops @> ?::jsonb", JSON.stringify([{ clientId }]));
  if (from) add("t.trip_date >= ?", from);
  if (to) add("t.trip_date <= ?", to);
  params.push(Math.min(Number(limit) || 50, 200), Math.max(Number(offset) || 0, 0));
  return query(
    `select ${COLS} ${FROM} ${where.length ? "where " + where.join(" and ") : ""}
     order by t.trip_date desc, t.created_at desc limit $${params.length - 1} offset $${params.length}`,
    params,
  );
}

export async function totalsFor(userId) {
  const year = todayIn(TZ).slice(0, 4) + "-01-01";
  const rows = await sql`select
      count(*) filter (where status = 'submitted')::int as unpaid_trips,
      coalesce(sum(miles) filter (where status = 'submitted'), 0)::float8 as unpaid_miles,
      coalesce(sum(amount) filter (where status = 'submitted'), 0)::float8 as unpaid_amount,
      count(*) filter (where trip_date >= ${year})::int as year_trips,
      coalesce(sum(miles) filter (where trip_date >= ${year}), 0)::float8 as year_miles,
      coalesce(sum(amount) filter (where trip_date >= ${year}), 0)::float8 as year_amount,
      count(*)::int as all_trips
    from trips where user_id = ${userId}`;
  return rows[0];
}

export async function deleteTrip(id) {
  await sql`update calendar_events set trip_id = null, reminded_at = coalesce(reminded_at, now()) where trip_id = ${id}`;
  await sql`delete from trips where id = ${id}`;
}

// Admins can change the miles (the amount follows, at the trip's own rate), the date and the note.
export async function editTrip(id, input, adminId) {
  const t = await tripById(id);
  if (!t) throw new UserError("That trip is gone.");
  const m = round1(input.miles);
  if (!(m >= 0 && m <= 5000)) throw new UserError("Miles must be between 0 and 5,000.");
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(input.date || "")) ? input.date : t.trip_date;
  const status = input.status === "paid" || input.status === "submitted" ? input.status : t.status;
  await sql`update trips set miles = ${m}, amount = round(${m}::numeric * rate, 2), trip_date = ${date}, note = ${text(input.note ?? t.note, 500)},
      edit_note = ${text(input.editNote ?? t.edit_note, 300)},
      status = ${status}, payout_id = case when ${status} = 'submitted' then null else payout_id end,
      edited_by = ${adminId}, edited_at = now(), updated_at = now()
    where id = ${id}`;
  return tripById(id);
}
