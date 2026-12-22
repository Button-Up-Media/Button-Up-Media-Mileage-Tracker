// Clients and their locations. Only admins add or change them; everyone picks from them when logging a trip.
import { sql } from "./db.js";
import { logoUrl } from "./format.js";

export async function listClients({ all = false } = {}) {
  const clients = all
    ? await sql`select c.id, c.name, c.color, c.notes, c.active, g.v as logo_v from clients c
        left join client_logos g on g.client_id = c.id order by c.active desc, lower(c.name)`
    : await sql`select c.id, c.name, c.color, c.notes, c.active, g.v as logo_v from clients c
        left join client_logos g on g.client_id = c.id where c.active order by lower(c.name)`;
  const locs = await sql`select id, client_id, label, address, lat, lng from client_locations where active order by created_at`;
  const byClient = new Map(clients.map(({ logo_v, ...c }) => [c.id, { ...c, logo: logoUrl(c.id, logo_v), locations: [] }]));
  for (const l of locs) byClient.get(l.client_id)?.locations.push({ id: l.id, label: l.label, address: l.address, lat: l.lat, lng: l.lng });
  return [...byClient.values()];
}

export async function getClient(id) {
  const rows = await sql`select c.id, c.name, c.color, c.notes, c.active, g.v as logo_v from clients c
    left join client_logos g on g.client_id = c.id where c.id = ${id}`;
  if (!rows[0]) return null;
  const { logo_v, ...c } = rows[0];
  const locations = await sql`select id, label, address, lat, lng, place_id from client_locations where client_id = ${id} and active order by created_at`;
  return { ...c, logo: logoUrl(c.id, logo_v), locations };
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

// How each client looks in a list: its colour and (if it has one) where its logo is.
export async function clientLooks() {
  const rows = await sql`select c.id, c.color, g.v from clients c left join client_logos g on g.client_id = c.id`;
  return Object.fromEntries(rows.map((r) => [r.id, { color: r.color, logo: logoUrl(r.id, r.v) }]));
}
