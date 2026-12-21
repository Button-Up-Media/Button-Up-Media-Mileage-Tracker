// One-time links in emails: confirm your email (48 hours), reset your password (1 hour).
// Only a hash of each token is stored, so a database leak can't be turned into working links.
import { sql } from "./db.js";
import { newToken, sha256 } from "./secure.js";
import { sendMail } from "./mail.js";
import { resetEmail, signupEmail, verifyEmail } from "./emails.js";
import { firstName } from "./format.js";
import { notify } from "./push.js";

export async function issueToken(userId, purpose, minutes) {
  const t = newToken();
  await sql`insert into auth_tokens (token_hash, user_id, purpose, expires_at)
    values (${sha256(t)}, ${userId}, ${purpose}, now() + make_interval(mins => ${minutes}))`;
  return t;
}

export async function peekToken(token, purpose) {
  if (!token) return null;
  const rows = await sql`select user_id from auth_tokens where token_hash = ${sha256(token)} and purpose = ${purpose} and used_at is null and expires_at > now()`;
  return rows[0]?.user_id || null;
}

export async function useToken(token, purpose) {
  if (!token) return null;
  const rows = await sql`update auth_tokens set used_at = now() where token_hash = ${sha256(token)} and purpose = ${purpose}
    and used_at is null and expires_at > now() returning user_id`;
  return rows[0]?.user_id || null;
}

export async function sendVerification(user, base) {
  const t = await issueToken(user.id, "verify", 48 * 60);
  const url = `${base}/verify?token=${encodeURIComponent(t)}`;
  const r = await sendMail({ to: user.email, ...verifyEmail({ name: firstName(user.name), url }) });
  // No email went out (not set up yet, or the service said no): the link goes to the logs so an admin can pass it on.
  if (!r.sent) console.log("[verify link]", user.email, url);
  return r;
}

export async function sendReset(user, base) {
  const t = await issueToken(user.id, "reset", 60);
  const url = `${base}/reset?token=${encodeURIComponent(t)}`;
  const r = await sendMail({ to: user.email, ...resetEmail({ url }) });
  if (!r.sent) console.log("[reset link]", user.email, url);
  return r;
}

// Someone new is waiting for approval: tell the admins (email and push).
export async function announcePending(user, base) {
  const admins = await sql`select id, email from users where role = 'admin' and status = 'active' and email_verified`;
  await Promise.all([
    sendMail({ to: admins.map((a) => a.email), ...signupEmail({ user, url: base + "/admin/team" }) }),
    ...admins.map((a) => notify(a.id, { title: `${user.name || user.email} wants into Mileage`, body: "Tap to approve them.", url: "/admin/team", item: "signup:" + user.id })),
  ]);
}
