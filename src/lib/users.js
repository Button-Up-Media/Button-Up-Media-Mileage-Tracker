// People: employees and admins. Admin emails come from ADMIN_EMAILS (Juan by default); admins can promote others.
import { query, sql } from "./db.js";
import { newId } from "./secure.js";
import { getSetting } from "./settings.js";

export const DOMAIN = "buttonupmedia.com";
const COLS = `id, email, name, role, status, email_verified, password_hash is not null as has_password, home_label,
  home_address, home_lat, home_lng, setup, prefs, created_at, last_seen_at`;

export function adminEmails() {
  return String(process.env.ADMIN_EMAILS || "juan.h@buttonupmedia.com")
    .split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
}
export const isAdminEmail = (email) => adminEmails().includes(String(email || "").toLowerCase());
export const cleanEmail = (e) => String(e || "").trim().toLowerCase();

export async function userById(id) {
  if (!id) return null;
  const rows = await query(`select ${COLS} from users where id = $1 limit 1`, [id]);
  return rows[0] || null;
}

export async function userByEmail(email) {
  if (!email) return null;
  const rows = await query(`select ${COLS} from users where email = $1 limit 1`, [cleanEmail(email)]);
  return rows[0] || null;
}

export async function passwordHashFor(email) {
  const rows = await sql`select id, password_hash, status from users where email = ${cleanEmail(email)} limit 1`;
  return rows[0] || null;
}

// Does a newly verified account need an admin's OK before it can log trips?
export async function startingStatus(email) {
  if (isAdminEmail(email)) return "active";
  const { approval } = await getSetting("signup");
  if (approval === "none") return "active";
  if (approval === "all") return "pending";
  return cleanEmail(email).endsWith("@" + DOMAIN) ? "active" : "pending";
}

export async function createUser({ email, name, passwordHash = null, verified = false }) {
  const e = cleanEmail(email);
  const status = verified ? await startingStatus(e) : "pending";
  const role = verified && isAdminEmail(e) ? "admin" : "employee";
  const rows = await sql`insert into users (id, email, name, password_hash, email_verified, role, status)
    values (${newId()}, ${e}, ${String(name || "").trim().slice(0, 80)}, ${passwordHash}, ${verified}, ${role}, ${status})
    on conflict (email) do nothing returning id`;
  return rows[0] ? userById(rows[0].id) : null;
}

// Google vouched for this email. Make the account if it's new, or mark an existing one verified.
export async function upsertGoogleUser(profile) {
  const email = cleanEmail(profile.email);
  let u = await userByEmail(email);
  if (!u) {
    await createUser({ email, name: profile.name || email.split("@")[0], verified: true });
    return userByEmail(email);
  }
  if (!u.email_verified) await markVerified(u.id, email);
  if (!u.name && profile.name) await sql`update users set name = ${String(profile.name).slice(0, 80)} where id = ${u.id}`;
  return userByEmail(email);
}

export async function markVerified(id, email) {
  const status = await startingStatus(email);
  // pending only moves on when the account needs no approval; disabled stays disabled.
  await sql`update users set email_verified = true,
    status = case when status = 'pending' and ${status} = 'active' then 'active' else status end
    where id = ${id}`;
}

// Admin emails always end up as active admins once the email is proven, even if the list changed later.
export async function promoteIfListed(u) {
  if (!u || !u.email_verified || !isAdminEmail(u.email)) return u;
  if (u.role === "admin" && u.status === "active") return u;
  await sql`update users set role = 'admin', status = 'active' where id = ${u.id}`;
  return { ...u, role: "admin", status: "active" };
}

export async function adminsToNotify(kind) {
  const rows = await sql`select id, email, name, prefs from users where role = 'admin' and status = 'active' and email_verified`;
  return rows.filter((a) => (a.prefs || {})[kind] !== false);
}

export async function touch(id) {
  await sql`update users set last_seen_at = now() where id = ${id} and (last_seen_at is null or last_seen_at < now() - interval '5 minutes')`;
}

export const setupDone = (u) => Boolean(u?.setup?.done);
