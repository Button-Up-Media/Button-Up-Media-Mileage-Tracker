// Client logos: one small square picture per client, shown where the initials used to be.
import { createHash } from "node:crypto";
import { sql } from "./db.js";
import { UserError } from "./trips.js";

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const starts = {
  "image/png": (b) => b.subarray(0, 8).equals(PNG),
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  "image/webp": (b) => b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP",
};

// What the client form sends: a picture the browser already shrank to a square tile. Only a small PNG, JPEG or WebP
// whose first bytes really are that kind of file gets in.
export function readLogo(dataUrl) {
  const m = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(String(dataUrl || ""));
  if (!m) throw new UserError("That logo couldn't be read. Try a PNG or JPG.");
  const bytes = Buffer.from(m[2], "base64");
  if (bytes.length < 60 || !starts[m[1]](bytes)) throw new UserError("That logo couldn't be read. Try a PNG or JPG.");
  if (bytes.length > 300000) throw new UserError("That logo is too big. Try a smaller picture.");
  return { mime: m[1], data: bytes.toString("base64"), v: createHash("sha256").update(bytes).digest("hex").slice(0, 12) };
}

export async function saveLogo(clientId, logo) {
  await sql`insert into client_logos (client_id, mime, data, v, source) values (${clientId}, ${logo.mime}, ${logo.data}, ${logo.v}, 'admin')
    on conflict (client_id) do update set mime = excluded.mime, data = excluded.data, v = excluded.v, source = 'admin', updated_at = now()`;
}

export async function removeLogo(clientId) {
  await sql`delete from client_logos where client_id = ${clientId}`;
}

export async function loadLogo(clientId) {
  const rows = await sql`select mime, data, v from client_logos where client_id = ${clientId}`;
  return rows[0] ? { mime: rows[0].mime, v: rows[0].v, bytes: Buffer.from(rows[0].data, "base64") } : null;
}
