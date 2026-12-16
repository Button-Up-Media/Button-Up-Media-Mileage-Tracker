// Addresses and road distances.
// With GOOGLE_MAPS_API_KEY: Google Places for the address search, Google Routes for driving miles.
// Without it: Photon (OpenStreetMap) for the address search and the public OSRM router for miles.
// If every service is down, a straight-line estimate (x1.25 for roads) keeps the form working, marked "estimate".
// Every address the browser picks comes back signed, so the server knows the coordinates are ours, not typed in.
import { sql } from "./db.js";
import { hmac, sameText } from "./secure.js";

const KEY = () => process.env.GOOGLE_MAPS_API_KEY || "";
export const mapsProvider = () => (KEY() ? "google" : "osm");
const UA = "ButtonUpMedia-Mileage/1.0";
const METERS_PER_MILE = 1609.344;

const r6 = (n) => Math.round(Number(n) * 1e6) / 1e6;
const okNum = (n, lim) => Number.isFinite(Number(n)) && Math.abs(Number(n)) <= lim;
export const okPoint = (p) => p && okNum(p.lat, 90) && okNum(p.lng, 180);

export function signPlace(p) {
  return hmac("place", [r6(p.lat), r6(p.lng), String(p.address || "").slice(0, 300)].join("|"));
}
export function checkPlace(p) {
  return okPoint(p) && typeof p.sig === "string" && sameText(p.sig, signPlace(p));
}
const signed = (p) => ({ ...p, lat: r6(p.lat), lng: r6(p.lng), sig: signPlace({ ...p, lat: r6(p.lat), lng: r6(p.lng) }) });

async function getJson(url, init = {}) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(7000), cache: "no-store" });
  if (!res.ok) throw new Error(`${new URL(url).host} ${res.status}`);
  return res.json();
}

// ---------- address search ----------

export async function suggest(q, { session = "", near = null } = {}) {
  q = String(q || "").trim().slice(0, 200);
  if (q.length < 3) return [];
  if (KEY()) {
    const body = { input: q, includedRegionCodes: ["us"], sessionToken: session || undefined };
    if (okPoint(near)) body.locationBias = { circle: { center: { latitude: near.lat, longitude: near.lng }, radius: 50000 } };
    const d = await getJson("https://places.googleapis.com/v1/places:autocomplete", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": KEY() },
      body: JSON.stringify(body),
    });
    return (d.suggestions || [])
      .map((s) => s.placePrediction)
      .filter(Boolean)
      .slice(0, 6)
      .map((p) => ({
        id: p.placeId,
        main: p.structuredFormat?.mainText?.text || p.text?.text || "",
        secondary: p.structuredFormat?.secondaryText?.text || "",
      }));
  }
  const u = new URL("https://photon.komoot.io/api/");
  u.searchParams.set("q", q);
  u.searchParams.set("limit", "6");
  u.searchParams.set("lang", "en");
  if (okPoint(near)) { u.searchParams.set("lat", near.lat); u.searchParams.set("lon", near.lng); }
  const d = await getJson(u, { headers: { "User-Agent": UA } });
  return (d.features || []).slice(0, 6).map((f) => {
    const p = f.properties || {};
    const street = [p.housenumber, p.street].filter(Boolean).join(" ");
    const main = p.name && p.name !== street ? p.name : street || p.name || p.city || "";
    const area = [p.city || p.county, p.state, p.postcode].filter(Boolean).join(", ");
    const secondary = [p.name && street && p.name !== street ? street : "", area].filter(Boolean).join(", ");
    const [lng, lat] = f.geometry?.coordinates || [];
    const address = [street || p.name, area].filter(Boolean).join(", ");
    return { id: "osm:" + lat + "," + lng, main, secondary, place: signed({ name: p.name || street, address, lat, lng, placeId: null }) };
  }).filter((s) => okPoint(s.place));
}

export async function placeDetails(id, { session = "" } = {}) {
  if (!KEY() || !/^[\w-]{10,300}$/.test(String(id))) throw new Error("Unknown place");
  const u = new URL("https://places.googleapis.com/v1/places/" + encodeURIComponent(id));
  if (session) u.searchParams.set("sessionToken", session);
  const d = await getJson(u, {
    headers: { "X-Goog-Api-Key": KEY(), "X-Goog-FieldMask": "id,formattedAddress,location,displayName" },
  });
  const lat = d.location?.latitude, lng = d.location?.longitude;
  if (!okPoint({ lat, lng })) throw new Error("No location for that place");
  return signed({ name: d.displayName?.text || "", address: d.formattedAddress || "", lat, lng, placeId: d.id || id });
}

// ---------- road distance ----------

function haversine(a, b) {
  const rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.sqrt(h));
}

const legKey = (a, b) => [a.lat, a.lng, b.lat, b.lng].map((n) => Number(n).toFixed(4)).join(",");

async function googleLeg(a, b) {
  const d = await getJson("https://routes.googleapis.com/directions/v2:computeRoutes", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": KEY(), "X-Goog-FieldMask": "routes.distanceMeters" },
    body: JSON.stringify({
      origin: { location: { latLng: { latitude: a.lat, longitude: a.lng } } },
      destination: { location: { latLng: { latitude: b.lat, longitude: b.lng } } },
      travelMode: "DRIVE",
      routingPreference: "TRAFFIC_UNAWARE",
    }),
  });
  const m = d.routes?.[0]?.distanceMeters;
  if (!Number.isFinite(m)) throw new Error("no route");
  return m;
}

async function osrmLeg(a, b) {
  const d = await getJson(
    `https://router.project-osrm.org/route/v1/driving/${a.lng},${a.lat};${b.lng},${b.lat}?overview=false&alternatives=false&steps=false`,
    { headers: { "User-Agent": UA } },
  );
  const m = d.routes?.[0]?.distance;
  if (d.code !== "Ok" || !Number.isFinite(m)) throw new Error("no route");
  return m;
}

async function leg(a, b) {
  if (haversine(a, b) < 30) return { meters: 0, source: "same" };
  const key = legKey(a, b);
  const hit = await sql`select meters, source from distance_cache where key = ${key}`;
  if (hit[0]) return { meters: Number(hit[0].meters), source: hit[0].source };
  const tries = KEY() ? [["google", googleLeg], ["osrm", osrmLeg]] : [["osrm", osrmLeg]];
  for (const [source, fn] of tries) {
    try {
      const meters = await fn(a, b);
      await sql`insert into distance_cache (key, meters, source) values (${key}, ${meters}, ${source}) on conflict (key) do nothing`;
      return { meters, source };
    } catch (e) {
      console.error("distance:", source, String(e.message || e).slice(0, 120));
    }
  }
  return { meters: haversine(a, b) * 1.25, source: "estimate" };
}

// points: [{lat, lng}, ...] in driving order. Returns miles per leg (to a tenth) and where the numbers came from.
export async function routeMiles(points) {
  const legs = await Promise.all(points.slice(1).map((p, i) => leg(points[i], p)));
  const miles = legs.map((l) => Math.round((l.meters / METERS_PER_MILE) * 10) / 10);
  const sources = legs.map((l) => l.source).filter((s) => s !== "same");
  const source = sources.includes("estimate") ? "estimate" : sources.includes("osrm") ? "osrm" : sources.length ? "google" : "google";
  return { miles, total: Math.round(miles.reduce((a, b) => a + b, 0) * 10) / 10, source };
}
