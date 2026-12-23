// Loads Button Up Media's client list (db/clients.json) into the database, once per client.
// Vercel runs it during every build, after the migration; clients already loaded (or added by hand
// under the same name) are skipped, so edits and deletions in the app stick. It never fails the build.
//
// Each address gets map coordinates from, in order: Google (when GOOGLE_MAPS_API_KEY is set), the US
// Census geocoder, then OpenStreetMap. A client is only added once every one of its addresses is found;
// otherwise it's tried again on the next build. The build log shows where every pin landed.
//
// A location can also carry "lookup" (other ways to write the address, tried when the address itself
// isn't found), "near" ([lat, lng]: every pin for it must land within "within" meters of that spot,
// 2500 unless set) and "repin" (a number: raise it to look the location up again and move a pin that
// was already loaded, like after a wrong match).
// A client's logo comes along too, when there's a picture named after its key in db/logos (key.webp, .png or
// .jpg; a small square). It's put in once per picture, so a logo an admin changes or takes off in the app stays
// that way, and a new picture here replaces only one that came from here.
// Only production builds load clients, so a preview build can't add them to the live database.
import { existsSync, readFileSync } from "node:fs";
import { createHash, randomBytes } from "node:crypto";

const url = process.env.DATABASE_URL;
const soft = process.argv.includes("--if-configured");
const fileArg = process.argv.find((a) => a.startsWith("--file="));
const file = fileArg ? fileArg.slice(7) : new URL("../db/clients.json", import.meta.url);
const UA = "ButtonUpMileage/1.0 (client list loader)";
const newId = () => randomBytes(12).toString("base64url");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

if (!url) {
  console.log("Client list: no DATABASE_URL, skipped.");
  process.exit(0);
}
if (process.env.VERCEL && process.env.VERCEL_ENV !== "production") {
  console.log(`Client list: skipped on ${process.env.VERCEL_ENV || "this"} builds; only production loads clients.`);
  process.exit(0);
}

// ---------- database (local Postgres or Neon, like the migration) ----------
let q, done = async () => {};
async function connect() {
  if (/@(localhost|127\.0\.0\.1)[:/]/.test(url)) {
    const { default: pg } = await import("pg");
    const client = new pg.Client({ connectionString: url });
    await client.connect();
    q = async (text, params = []) => (await client.query(text, params)).rows;
    done = () => client.end();
  } else {
    const { neon } = await import("@neondatabase/serverless");
    const sql = neon(url);
    q = (text, params = []) => sql.query(text, params);
  }
}

// ---------- logos ----------
const KINDS = { webp: "image/webp", png: "image/png", jpg: "image/jpeg" };
function shippedLogo(key) {
  for (const [ext, mime] of Object.entries(KINDS)) {
    const f = new URL(`../db/logos/${key}.${ext}`, import.meta.url);
    if (!existsSync(f)) continue;
    const bytes = readFileSync(f);
    if (bytes.length > 300000) return null;
    return { mime, data: bytes.toString("base64"), v: createHash("sha256").update(bytes).digest("hex").slice(0, 12) };
  }
  return null;
}

// ---------- geocoding ----------
const inFlorida = (p) => p && p.lat > 24.3 && p.lat < 31.1 && p.lng > -87.7 && p.lng < -79.8;
const plain = (a) => a.replace(/,?\s*(ste|suite|unit|#)\s*[\w-]+/gi, "").replace(/\s+,/g, ",").trim();
const meters = (a, b) => {
  const R = 6371000, r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
async function getJson(u, init = {}) {
  const res = await fetch(u, { ...init, signal: AbortSignal.timeout(9000) });
  if (!res.ok) throw new Error(`${new URL(u).host} ${res.status}`);
  return res.json();
}

async function google(address) {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) return null;
  const d = await getJson("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": "places.id,places.location,places.formattedAddress" },
    body: JSON.stringify({ textQuery: address, regionCode: "us" }),
  });
  const p = d.places?.[0];
  return p?.location ? { lat: p.location.latitude, lng: p.location.longitude, placeId: p.id, via: "google" } : null;
}
async function census(address) {
  const u = new URL("https://geocoding.geo.census.gov/geocoder/locations/onelineaddress");
  u.searchParams.set("address", plain(address));
  u.searchParams.set("benchmark", "Public_AR_Current");
  u.searchParams.set("format", "json");
  const m = (await getJson(u)).result?.addressMatches?.[0];
  return m ? { lat: m.coordinates.y, lng: m.coordinates.x, via: "census", matched: m.matchedAddress } : null;
}
let lastOsm = 0;
async function osm(address) {
  await wait(Math.max(0, 1100 - (Date.now() - lastOsm))); // OpenStreetMap asks for at most one lookup a second
  lastOsm = Date.now();
  const u = new URL("https://nominatim.openstreetmap.org/search");
  u.searchParams.set("q", plain(address));
  u.searchParams.set("format", "jsonv2");
  u.searchParams.set("limit", "1");
  u.searchParams.set("countrycodes", "us");
  const r = (await getJson(u, { headers: { "User-Agent": UA } }))[0];
  return r ? { lat: Number(r.lat), lng: Number(r.lon), via: "osm " + (r.addresstype || r.type || ""), matched: r.display_name } : null;
}
const tryIt = async (fn, address) => {
  try {
    const p = await fn(address);
    return inFlorida(p) ? p : null;
  } catch (e) {
    return { error: String(e.message || e).slice(0, 80) };
  }
};

async function locateOne(address, loc) {
  const fits = (p) => {
    if (!p || p.error || !loc.near) return p;
    const off = meters(p, { lat: loc.near[0], lng: loc.near[1] });
    return off > (loc.within || 2500) ? { error: `${p.via.split(" ")[0]} put it ${Math.round(off)} m from where it should be (${String(p.matched || "").slice(0, 60)})` } : p;
  };
  const g = fits(await tryIt(google, address));
  const c = fits(await tryIt(census, address));
  const o = fits(await tryIt(osm, address));
  const best = [g, c, o].find((p) => p && !p.error);
  if (!best) return { error: [g, c, o].map((p) => p?.error).filter(Boolean).join("; ") || "no match" };
  // A second opinion, so the log shows how much the services agree.
  const other = [c, o].find((p) => p && !p.error && p !== best);
  return { ...best, check: other ? `${other.via.split(" ")[0]} ${Math.round(meters(best, other))} m away` : "no second opinion" };
}
async function locate(loc) {
  if (Number.isFinite(loc.lat) && Number.isFinite(loc.lng)) return { lat: loc.lat, lng: loc.lng, via: "set by hand" };
  const errors = [];
  for (const address of [loc.address, ...(loc.lookup || [])]) {
    const r = await locateOne(address, loc);
    if (!r.error) return address === loc.address ? r : { ...r, via: `${r.via} as "${address}"` };
    errors.push(r.error);
  }
  return { error: [...new Set(errors)].join("; ") };
}

// Two builds running at once could each add the same client. Keep one copy the loader made (the one
// trips point at, else the oldest), move calendar matches over to it, and remove the others. A copy
// that trips point at is never removed.
async function dedupe(name) {
  const rows = await q("select id from clients where lower(name) = lower($1) and created_by is null order by created_at, id", [name]);
  if (rows.length < 2) return;
  for (const r of rows) {
    r.used = (await q("select 1 from trips where start_point->>'clientId' = $1 or stops @> $2::jsonb limit 1",
      [r.id, JSON.stringify([{ clientId: r.id }])])).length > 0;
  }
  const keep = (rows.find((r) => r.used) || rows[0]).id;
  for (const r of rows) {
    if (r.id === keep) continue;
    if (r.used) {
      console.log(`Client list: ${name} is in the app twice and both copies have trips. Merge them by hand in Admin → Clients.`);
      continue;
    }
    await q(`update calendar_events e set client_id = $1, location_id = (
        select k.id from client_locations k join client_locations d on d.id = e.location_id
        where k.client_id = $1 and k.label = d.label limit 1)
      where e.client_id = $2`, [keep, r.id]);
    await q("delete from clients where id = $1", [r.id]);
    console.log(`Client list: removed a duplicate of ${name}.`);
  }
}

// ---------- load ----------
try {
  await connect();
  const { clients } = JSON.parse(readFileSync(file, "utf8"));
  const row = await q("select value from settings where key = 'seeded_clients'");
  const seeded = new Set(row[0]?.value?.keys || []);
  const pins = { ...(row[0]?.value?.pins || {}) };
  const existing = new Set((await q("select lower(name) as n from clients")).map((r) => r.n));
  for (const c of clients) await dedupe(c.name);
  const todo = clients.filter((c) => !seeded.has(c.key));
  if (!todo.length) console.log("Client list: everything already loaded.");
  for (const c of todo) {
    if (existing.has(c.name.toLowerCase())) {
      seeded.add(c.key);
      console.log(`Client list: ${c.name} is already in the app, left as it is.`);
      continue;
    }
    const found = [];
    for (const l of c.locations) found.push({ ...l, at: await locate(l) });
    const missing = found.filter((l) => l.at.error);
    if (missing.length) {
      for (const l of missing) console.log(`Client list: couldn't place ${c.name} – ${l.label} (${l.address}): ${l.at.error}. Will try again next build.`);
      continue;
    }
    // The client's key is its id, so if another build got here first, this insert does nothing.
    const id = c.key;
    const made = await q("insert into clients (id, name, color, notes) values ($1, $2, $3, $4) on conflict (id) do nothing returning id",
      [id, c.name, c.color || "sun", c.notes || ""]);
    if (!made.length) {
      seeded.add(c.key);
      continue;
    }
    try {
      for (const l of found) {
        await q("insert into client_locations (id, client_id, label, address, lat, lng, place_id) values ($1, $2, $3, $4, $5, $6, $7)",
          [newId(), id, l.label || "", l.address, l.at.lat, l.at.lng, l.at.placeId || null]);
        console.log(`Client list: ${c.name} – ${l.label}: ${l.at.lat.toFixed(5)}, ${l.at.lng.toFixed(5)} (${l.at.via}${l.at.check ? "; " + l.at.check : ""})`);
      }
    } catch (e) {
      await q("delete from clients where id = $1", [id]);
      throw e;
    }
    seeded.add(c.key);
    for (const l of c.locations) if (l.repin) pins[`${c.key}/${l.label}`] = l.repin; // just looked up, no need to again
  }
  // Look up again any loaded location whose "repin" went up, and move its pin.
  for (const c of clients) {
    if (!seeded.has(c.key)) continue;
    for (const l of c.locations) {
      const tag = `${c.key}/${l.label}`;
      if (!l.repin || l.repin <= (pins[tag] || 0)) continue;
      const at = await locate(l);
      if (at.error) {
        console.log(`Client list: couldn't move the pin for ${c.name} – ${l.label}: ${at.error}. Will try again next build.`);
        continue;
      }
      const moved = await q(`update client_locations set lat = $1, lng = $2, place_id = $3, address = $4
        where label = $5 and client_id in (select id from clients where id = $6 or (lower(name) = lower($7) and created_by is null))
        returning id`, [at.lat, at.lng, at.placeId || null, l.address, l.label, c.key, c.name]);
      console.log(`Client list: moved the pin for ${c.name} – ${l.label} to ${at.lat.toFixed(5)}, ${at.lng.toFixed(5)} (${at.via}${at.check ? "; " + at.check : ""}${at.matched ? "; " + String(at.matched).slice(0, 70) : ""}), ${moved.length} location${moved.length === 1 ? "" : "s"}.`);
      pins[tag] = l.repin;
    }
  }
  // Logos: once per picture, for every client row with that name (a client added by hand before the list counts).
  const logos = { ...(row[0]?.value?.logos || {}) };
  for (const c of clients) {
    const pic = /^[a-z0-9-]+$/.test(c.key) ? shippedLogo(c.key) : null;
    if (!pic || logos[c.key] === pic.v) continue;
    const rows = await q("select id from clients where id = $1 or lower(name) = lower($2)", [c.key, c.name]);
    if (!rows.length) continue; // the client isn't in yet; next build
    let put = 0;
    for (const { id } of rows) {
      put += (await q(`insert into client_logos (client_id, mime, data, v, source) values ($1, $2, $3, $4, 'list')
        on conflict (client_id) do update set mime = excluded.mime, data = excluded.data, v = excluded.v, updated_at = now()
        where client_logos.source = 'list' returning client_id`, [id, pic.mime, pic.data, pic.v])).length;
    }
    logos[c.key] = pic.v;
    console.log(put ? `Client list: logo for ${c.name} is in.` : `Client list: ${c.name} already has a logo added in the app, left as it is.`);
  }
  const bare = await q("select c.name from clients c left join client_logos g on g.client_id = c.id where c.active and g.client_id is null order by lower(c.name)");
  if (bare.length) console.log(`Client list: no logo yet for ${bare.map((r) => r.name).join(", ")}. Add one in the app (Admin > Clients) or put a picture in db/logos.`);
  await q(`insert into settings (key, value, updated_by) values ('seeded_clients', $1::jsonb, 'client list')
    on conflict (key) do update set value = excluded.value, updated_at = now()`, [JSON.stringify({ keys: [...seeded], pins, logos })]);
} catch (e) {
  console.log("Client list: not loaded this time:", String(e.message || e).slice(0, 200));
  if (!soft) process.exitCode = 1;
} finally {
  await done().catch(() => {});
}
