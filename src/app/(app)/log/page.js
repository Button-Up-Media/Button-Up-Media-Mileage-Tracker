import { requireUser } from "@/lib/session";
import { listClients } from "@/lib/clients";
import { currentRate } from "@/lib/settings";
import { shootById } from "@/lib/calendar";
import { tripById } from "@/lib/trips";
import { sql } from "@/lib/db";
import { signPlace } from "@/lib/geo";
import { TZ, todayIn } from "@/lib/format";
import TripBuilder from "@/components/TripBuilder";

export const metadata = { title: "Log a trip · Mileage" };

// Places this person typed in before, so a repeat errand is one tap. Signed again, since they came from our database.
async function recentPlaces(userId) {
  const rows = await sql`select s as stop from trips t, jsonb_array_elements(t.stops) s
    where t.user_id = ${userId} and s->>'kind' = 'custom' order by t.created_at desc limit 40`;
  const seen = new Set(), out = [];
  for (const { stop } of rows) {
    const k = stop.address;
    if (!k || seen.has(k)) continue;
    seen.add(k);
    const place = { name: stop.label, address: stop.address, lat: stop.lat, lng: stop.lng, placeId: null };
    out.push({ label: stop.label, purpose: stop.purpose || "", place: { ...place, sig: signPlace(place) } });
    if (out.length >= 6) break;
  }
  return out;
}

const asInput = (p) =>
  p.kind === "client" ? { kind: "client", clientId: p.clientId, locationId: p.locationId, purpose: p.purpose || "" }
  : p.kind === "custom" ? { kind: "custom", label: p.label, purpose: p.purpose || "", place: { name: p.label, address: p.address, lat: p.lat, lng: p.lng, placeId: null, sig: signPlace({ address: p.address, lat: p.lat, lng: p.lng }) } }
  : { kind: "home" };

export default async function Log({ searchParams }) {
  const u = await requireUser();
  const sp = await searchParams;
  const [clients, rate, recent] = await Promise.all([listClients(), currentRate(), recentPlaces(u.id)]);
  const today = todayIn(TZ);
  let prefill = null;
  if (sp?.event) {
    const s = await shootById(u.id, String(sp.event));
    if (s && !s.trip_id) {
      const c = clients.find((x) => x.id === s.client_id);
      const loc = c && (c.locations.find((l) => l.id === s.location_id) || (c.locations.length === 1 ? c.locations[0] : null));
      prefill = {
        eventId: s.event_id, eventTitle: s.title, date: s.day > today ? today : s.day,
        stops: loc ? [{ kind: "client", clientId: c.id, locationId: loc.id, purpose: "" }] : [],
        pickClient: c && !loc ? c.id : null,
      };
    }
  } else if (sp?.from) {
    const t = await tripById(String(sp.from));
    if (t && (t.user_id === u.id || u.role === "admin")) {
      prefill = { date: today, start: asInput(t.start_point), stops: t.stops.map(asInput), roundTrip: t.round_trip, repeat: true };
    }
  }
  return (
    <TripBuilder
      clients={clients}
      home={{ label: u.home_label || "Home", address: u.home_address, lat: u.home_lat, lng: u.home_lng }}
      rate={rate}
      today={today}
      recent={recent}
      prefill={prefill}
    />
  );
}
