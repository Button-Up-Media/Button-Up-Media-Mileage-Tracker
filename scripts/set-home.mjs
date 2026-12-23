// Sets someone's home base directly, for an address the search can't find.
// Someone with access to the Vercel project puts one line in the HOME_BASE_SET setting (Production) and redeploys:
//   {"email":"name@example.com","address":"123 Farm Rd, Homestead, FL 33030","lat":25.5,"lng":-80.4}
// A list of those works too. Each one is applied once, so the person can still change their home base afterwards,
// and nothing about them is written to the build log. With no HOME_BASE_SET this does nothing.
import { createHash } from "node:crypto";

const raw = (process.env.HOME_BASE_SET || "").trim();
if (!raw) process.exit(0);
const url = process.env.DATABASE_URL;
if (!url) {
  if (process.argv.includes("--if-configured")) process.exit(0);
  throw new Error("DATABASE_URL is not set");
}

const num = (n, lim) => typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= lim;
const clean = (s, max) => String(s || "").replace(/\s+/g, " ").trim().slice(0, max);
function read(text) {
  let list;
  try { list = JSON.parse(text); } catch { return null; }
  if (!Array.isArray(list)) list = [list];
  const out = [];
  for (const e of list) {
    if (!e || typeof e !== "object") return null;
    const email = clean(e.email, 200).toLowerCase(), address = clean(e.address, 300), label = clean(e.label, 40);
    if (!/^\S+@\S+\.\S+$/.test(email) || address.length < 5 || !num(e.lat, 90) || !num(e.lng, 180)) return null;
    out.push({ email, address, lat: e.lat, lng: e.lng, label });
  }
  return out;
}

const entries = read(raw);
if (!entries || !entries.length) {
  console.log("Home base: the HOME_BASE_SET setting isn't readable, so nothing was saved.");
  process.exit(0);
}

let q, done = async () => {};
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

const mark = (e) => createHash("sha256").update(JSON.stringify(e)).digest("hex").slice(0, 16);
const row = await q("select value from settings where key = 'home_set'");
const applied = Array.isArray(row[0]?.value?.applied) ? row[0].value.applied : [];
let saved = 0, missing = 0;
for (const e of entries) {
  const id = mark(e);
  if (applied.includes(id)) continue;
  const hit = await q(
    `update users set home_address = $2, home_lat = $3, home_lng = $4, home_label = coalesce(nullif($5, ''), home_label),
       setup = setup || '{"home":"done"}'::jsonb where email = $1 returning id`,
    [e.email, e.address, e.lat, e.lng, e.label],
  );
  if (hit.length) { applied.push(id); saved++; } else missing++;
}
if (saved) {
  await q(
    `insert into settings (key, value, updated_by) values ('home_set', $1::jsonb, 'home base setting')
     on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now()`,
    [JSON.stringify({ applied: applied.slice(-50) })],
  );
  console.log(`Home base: saved for ${saved} ${saved === 1 ? "account" : "accounts"}.`);
}
if (missing) console.log(`Home base: no account yet for ${missing} of the emails, so nothing was saved for ${missing === 1 ? "it" : "them"}. It is tried again on the next deploy.`);
await done();
