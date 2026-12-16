// Your own account: name, home base, setup progress, and (for admins) which notifications you get.
import { fail, json } from "@/lib/http";
import { route } from "@/lib/api";
import { sql } from "@/lib/db";
import { checkPlace } from "@/lib/geo";

const SETUP = { home: ["done"], calendar: ["connected", "skipped"], install: ["done", "skipped"], notify: ["on", "skipped"], done: [true] };
const PREFS = ["tripEmail", "tripPush", "payrollEmail", "payrollPush"];

export const POST = route(async ({ user, body }) => {
  if (typeof body.name === "string") {
    const name = body.name.replace(/\s+/g, " ").trim().slice(0, 80);
    if (!name) return fail("Add your name.");
    await sql`update users set name = ${name} where id = ${user.id}`;
  }
  if (body.home) {
    const p = body.home.place || {};
    if (!checkPlace(p)) return fail("Pick your address from the search list.");
    const label = String(body.home.label || "Home").replace(/\s+/g, " ").trim().slice(0, 40) || "Home";
    await sql`update users set home_label = ${label}, home_address = ${String(p.address).slice(0, 300)}, home_lat = ${p.lat}, home_lng = ${p.lng},
      setup = setup || '{"home":"done"}'::jsonb where id = ${user.id}`;
  }
  if (body.setup && typeof body.setup === "object") {
    const patch = {};
    for (const [k, v] of Object.entries(body.setup)) if (SETUP[k]?.includes(v)) patch[k] = v;
    if (patch.done && user.home_lat == null && !body.home) return fail("Set your home base first.");
    if (body.setup.restart === true) await sql`update users set setup = jsonb_build_object('home', setup->'home') where id = ${user.id}`;
    else await sql`update users set setup = setup || ${JSON.stringify(patch)}::jsonb where id = ${user.id}`;
  }
  if (body.prefs && typeof body.prefs === "object" && user.role === "admin") {
    const patch = {};
    for (const k of PREFS) if (typeof body.prefs[k] === "boolean") patch[k] = body.prefs[k];
    await sql`update users set prefs = prefs || ${JSON.stringify(patch)}::jsonb where id = ${user.id}`;
  }
  return json({ ok: true });
});
