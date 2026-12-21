// Loads Button Up Media's client list (db/clients.json) into the database, once per client.
// Vercel runs it during every build, after the migration; clients already loaded (or added by hand
// under the same name) are skipped, so edits and deletions in the app stick. It never fails the build.
//
// Each address gets map coordinates from, in order: Google (when GOOGLE_MAPS_API_KEY is set), the US
// Census geocoder, then OpenStreetMap. A client is only added once every one of its addresses is found;
// otherwise it's tried again on the next build. The build log shows where every pin landed.
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";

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
  return m ? { lat: m.coordinates.y, lng: m.coordinates.x, via: "census" } : null;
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
  return r ? { lat: Number(r.lat), lng: Number(r.lon), via: "osm " + (r.addresstype || r.type || "") } : null;
}
const tryIt = async (fn, address) => {
  try {
    const p = await fn(address);
    return inFlorida(p) ? p : null;
  } catch (e) {
    return { error: String(e.message || e).slice(0, 80) };
  }
};

async function locate(loc) {
  if (Number.isFinite(loc.lat) && Number.isFinite(loc.lng)) return { lat: loc.lat, lng: loc.lng, via: "set by hand" };
  const g = await tryIt(google, loc.address);
  const c = await tryIt(census, loc.address);
  const o = await tryIt(osm, loc.address);
  const best = [g, c, o].find((p) => p && !p.error);
  if (!best) return { error: [g, c, o].map((p) => p?.error).filter(Boolean).join("; ") || "no match" };
  // A second opinion, so the log shows how much the services agree.
  const other = [c, o].find((p) => p && !p.error && p !== best);
  return { ...best, check: other ? `${other.via.split(" ")[0]} ${Math.round(meters(best, other))} m away` : "no second opinion" };
}

// ---------- load ----------
try {
  await connect();
  const { clients } = JSON.parse(readFileSync(file, "utf8"));
  const row = await q("select value from settings where key = 'seeded_clients'");
  const seeded = new Set(row[0]?.value?.keys || []);
  const existing = new Set((await q("select lower(name) as n from clients")).map((r) => r.n));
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
    const id = newId();
    await q("insert into clients (id, name, color, notes) values ($1, $2, $3, $4)", [id, c.name, c.color || "sun", c.notes || ""]);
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
  }
  await q(`insert into settings (key, value, updated_by) values ('seeded_clients', $1::jsonb, 'client list')
    on conflict (key) do update set value = excluded.value, updated_at = now()`, [JSON.stringify({ keys: [...seeded] })]);
} catch (e) {
  console.log("Client list: not loaded this time:", String(e.message || e).slice(0, 200));
  if (!soft) process.exitCode = 1;
} finally {
  await done().catch(() => {});
}
