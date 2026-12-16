// Clients and their locations. Only admins add or change them; everyone picks from them when logging a trip.
import { sql } from "./db.js";

export async function listClients({ all = false } = {}) {
  const clients = all
    ? await sql`select id, name, color, notes, active from clients order by active desc, lower(name)`
    : await sql`select id, name, color, notes, active from clients where active order by lower(name)`;
  const locs = await sql`select id, client_id, label, address, lat, lng from client_locations where active order by created_at`;
  const byClient = new Map(clients.map((c) => [c.id, { ...c, locations: [] }]));
  for (const l of locs) byClient.get(l.client_id)?.locations.push({ id: l.id, label: l.label, address: l.address, lat: l.lat, lng: l.lng });
  return [...byClient.values()];
}

export async function getClient(id) {
  const rows = await sql`select id, name, color, notes, active from clients where id = ${id}`;
  if (!rows[0]) return null;
  const locations = await sql`select id, label, address, lat, lng, place_id from client_locations where client_id = ${id} and active order by created_at`;
  return { ...rows[0], locations };
}

export async function locationById(id) {
  const rows = await sql`select l.id, l.label, l.address, l.lat, l.lng, l.client_id, c.name as client_name
    from client_locations l join clients c on c.id = l.client_id where l.id = ${id}`;
  return rows[0] || null;
}

export async function clientStats() {
  return sql`select s->>'clientId' as client_id, count(distinct t.id)::int as trips
    from trips t, jsonb_array_elements(t.stops) s where s->>'kind' = 'client' group by 1`;
}

export async function clientColors() {
  const rows = await sql`select id, color from clients`;
  return Object.fromEntries(rows.map((r) => [r.id, r.color]));
}
