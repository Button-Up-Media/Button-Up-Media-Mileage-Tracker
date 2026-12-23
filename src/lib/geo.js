// Addresses and road distances.
// With GOOGLE_MAPS_API_KEY: Google Places for the address search, Google Routes for driving miles.
// Without it: Photon (OpenStreetMap) for the address search and the public OSRM router for miles. Street numbers
// OpenStreetMap doesn't have (common on rural roads) come from the US Census address ranges.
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

async function getJson(url, init = {}, ms = 7000) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(ms), cache: "no-store" });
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
  const number = streetNumber(q);
  let found = { items: [], houses: [] }, down = null;
  try {
    found = await photon(q, near);
  } catch (e) {
    if (!number) throw e;
    down = e;
  }
  if (!number || found.houses.some((h) => h.number === number && onStreet(q, h.street))) return found.items;
  const exact = await byStreetNumber(q);
  if (!exact.length && down) throw down;
  const far = (a, b) => haversine(a.place, b.place) > 60;
  return [...exact, ...found.items.filter((it) => exact.every((x) => far(x, it)))].slice(0, 6);
}

async function photon(q, near) {
  const u = new URL("https://photon.komoot.io/api/");
  u.searchParams.set("q", q);
  u.searchParams.set("limit", "6");
  u.searchParams.set("lang", "en");
  if (okPoint(near)) { u.searchParams.set("lat", near.lat); u.searchParams.set("lon", near.lng); }
  const d = await getJson(u, { headers: { "User-Agent": UA } });
  const houses = [];
  const items = (d.features || []).slice(0, 6).map((f) => {
    const p = f.properties || {};
    if (p.housenumber) houses.push({ number: String(p.housenumber).toLowerCase(), street: p.street || p.name || "" });
    const street = [p.housenumber, p.street].filter(Boolean).join(" ");
    const main = p.name && p.name !== street ? p.name : street || p.name || p.city || "";
    const area = [p.city || p.county, p.state, p.postcode].filter(Boolean).join(", ");
    const secondary = [p.name && street && p.name !== street ? street : "", area].filter(Boolean).join(", ");
    const [lng, lat] = f.geometry?.coordinates || [];
    const address = [street || p.name, area].filter(Boolean).join(", ");
    return { id: "osm:" + lat + "," + lng, main, secondary, place: signed({ name: p.name || street, address, lat, lng, placeId: null }) };
  }).filter((s) => okPoint(s.place));
  return { items, houses };
}

// ---------- street numbers OpenStreetMap doesn't have ----------
// The Census places a number along its block from the range on that block, so the spot is close, not rooftop-exact.

const STATE = "FL"; // where the team drives: an address typed without a city or ZIP is tried here
const STREET_WORD = /^(st|street|ave?|avenue|rd|road|dr|drive|ln|lane|ct|court|pl|place|blvd|boulevard|terr?|terrace|way|hwy|highway|cir|circle|trl|trail|pkwy|parkway|path|loop|run|row|sq|square)\.?$/i;
const STAYS_UPPER = new Set(["N", "S", "E", "W", "NE", "NW", "SE", "SW", "US"]);
const ZIP = /^\d{5}(-\d{4})?$/;
const words = (q) => String(q || "").replace(/,/g, " ").split(/\s+/).filter(Boolean);
const tidy = (s) => String(s || "").trim().split(/\s+/)
  .map((w) => (STAYS_UPPER.has(w) ? w : /^\d/.test(w) ? w.toLowerCase() : w.charAt(0) + w.slice(1).toLowerCase())).join(" ");

// "1200 farm rd ..." -> "1200". Empty unless the text starts with a number and names a street after it.
export function streetNumber(q) {
  const w = words(q);
  return w.length >= 3 && /^\d{1,6}[a-z]?$/i.test(w[0]) ? w[0].toLowerCase() : "";
}
const hasZip = (q) => words(q).slice(1).some((w) => ZIP.test(w));

// Is a result with the right number also on the street that was typed? (Its "12th" must be there, or the street's name.)
const COMPASS = /^(n|s|e|w|ne|nw|se|sw|north|south|east|west|northeast|northwest|southeast|southwest)$/i;
const plainWords = (t) => words(t).map((w) => w.toLowerCase().replace(/^(\d+)(st|nd|rd|th)$/, "$1"));
function onStreet(q, street) {
  const typed = plainWords(q).slice(1).filter((w) => !ZIP.test(w));
  const key = typed.find((w) => /^\d+$/.test(w)) || typed.find((w) => w.length > 2 && !STREET_WORD.test(w) && !COMPASS.test(w));
  if (!key) return true;
  const there = plainWords(street);
  return /^\d+$/.test(key) ? there.includes(key) : there.some((w) => w.startsWith(key));
}

// A line under the list when someone typed a street number and nothing shown has it.
export function searchHint(q, items) {
  const n = streetNumber(q);
  if (!n || hasZip(q)) return "";
  const shown = (it) => (" " + it.main + " " + it.secondary + " ").toLowerCase().replace(/,/g, " ").includes(" " + n + " ");
  return items.some(shown) ? "" : "Don't see the street number? Add the ZIP code.";
}

async function census(text) {
  const u = new URL("https://geocoding.geo.census.gov/geocoder/locations/onelineaddress");
  u.searchParams.set("address", text);
  u.searchParams.set("benchmark", "Public_AR_Current");
  u.searchParams.set("format", "json");
  const d = await getJson(u, { headers: { "User-Agent": UA } }, 4000);
  return (d.result?.addressMatches || []).slice(0, 4).map((m) => {
    const [street, city, state, zip] = String(m.matchedAddress || "").split(",").map((x) => x.trim());
    const main = tidy(street);
    const secondary = [tidy(city), [state, zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
    const lat = m.coordinates?.y, lng = m.coordinates?.x;
    return { id: "us:" + lat + "," + lng, main, secondary, place: signed({ name: main, address: [main, secondary].filter(Boolean).join(", "), lat, lng, placeId: null }) };
  }).filter((s) => s.main && okPoint(s.place));
}

// As typed first. Without a ZIP, then with the state added, and once more without whatever follows the street name,
// because the town people use for a rural address is often not the one the post office does.
async function byStreetNumber(q) {
  const rounds = [[q]];
  if (!hasZip(q)) {
    const w = words(q);
    const end = w.findLastIndex((x, i) => i > 1 && STREET_WORD.test(x));
    const more = [`${q}, ${STATE}`];
    if (end > 1 && end < w.length - 1) more.push(`${w.slice(0, end + 1).join(" ")}, ${STATE}`);
    rounds.push(more);
  }
  for (const round of rounds) {
    const got = await Promise.all(round.map((t) => census(t).catch((e) => {
      console.error("suggest: census", String(e.message || e).slice(0, 120));
      return [];
    })));
    const hit = got.find((g) => g.length);
    if (hit) return hit;
  }
  return [];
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
