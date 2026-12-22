import { json } from "@/lib/http";
import { route } from "@/lib/api";
import { sql } from "@/lib/db";
import { newId } from "@/lib/secure";
import { cleanClient } from "@/lib/clientInput";
import { readLogo, saveLogo } from "@/lib/logos";

export const POST = route(async ({ user, body }) => {
  const c = cleanClient(body);
  const logo = body.logo ? readLogo(body.logo) : null;
  const id = newId();
  await sql`insert into clients (id, name, color, notes, created_by) values (${id}, ${c.name}, ${c.color}, ${c.notes}, ${user.id})`;
  for (const l of c.locations) {
    if (!l.place) continue;
    await sql`insert into client_locations (id, client_id, label, address, lat, lng, place_id)
      values (${newId()}, ${id}, ${l.label}, ${l.place.address}, ${l.place.lat}, ${l.place.lng}, ${l.place.placeId || null})`;
  }
  if (logo) await saveLogo(id, logo);
  return json({ id });
}, { admin: true, maxBytes: 460000 }); // room for the logo
