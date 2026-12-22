import { fail, json } from "@/lib/http";
import { route } from "@/lib/api";
import { sql } from "@/lib/db";
import { newId } from "@/lib/secure";
import { cleanClient } from "@/lib/clientInput";
import { readLogo, removeLogo, saveLogo } from "@/lib/logos";

// Save the whole client: name, colour, notes, logo (left alone unless a new one or "none" is sent) and its locations. Locations left out are retired (old trips keep
// their copy of the address), changed addresses become new locations.
export const PATCH = route(async ({ body, params }) => {
  const found = await sql`select id from clients where id = ${params.id}`;
  if (!found[0]) return fail("That client is gone.", 404);
  if (typeof body.active === "boolean" && !body.name) {
    await sql`update clients set active = ${body.active}, updated_at = now() where id = ${params.id}`;
    return json({ ok: true });
  }
  const c = cleanClient(body);
  const logo = typeof body.logo === "string" ? readLogo(body.logo) : null;
  await sql`update clients set name = ${c.name}, color = ${c.color}, notes = ${c.notes}, active = true, updated_at = now() where id = ${params.id}`;
  const keep = [];
  for (const l of c.locations) {
    if (l.id && !l.place) {
      await sql`update client_locations set label = ${l.label} where id = ${l.id} and client_id = ${params.id}`;
      keep.push(l.id);
      continue;
    }
    if (l.id) await sql`update client_locations set active = false where id = ${l.id} and client_id = ${params.id}`;
    const id = newId();
    await sql`insert into client_locations (id, client_id, label, address, lat, lng, place_id)
      values (${id}, ${params.id}, ${l.label}, ${l.place.address}, ${l.place.lat}, ${l.place.lng}, ${l.place.placeId || null})`;
    keep.push(id);
  }
  await sql`update client_locations set active = false where client_id = ${params.id} and not (id = any(${keep}::text[]))`;
  if (logo) await saveLogo(params.id, logo);
  else if (body.logo === null) await removeLogo(params.id);
  return json({ ok: true });
}, { admin: true, maxBytes: 460000 }); // room for the logo
