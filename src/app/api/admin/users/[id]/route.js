// Team changes: approve or turn away sign-ups, make or remove admins, switch people off and on.
import { fail, json } from "@/lib/http";
import { route } from "@/lib/api";
import { sql } from "@/lib/db";
import { isAdminEmail, userById } from "@/lib/users";

export const POST = route(async ({ user, body, params }) => {
  const t = await userById(params.id);
  if (!t) return fail("That person is gone.", 404);
  const action = String(body.action || "");
  const self = t.id === user.id;
  if (action === "approve") {
    await sql`update users set status = 'active', email_verified = true where id = ${t.id}`;
  } else if (action === "decline") {
    if (self) return fail("You can't turn yourself away.");
    const trips = await sql`select 1 from trips where user_id = ${t.id} limit 1`;
    if (trips[0]) await sql`update users set status = 'disabled' where id = ${t.id}`;
    else await sql`delete from users where id = ${t.id}`;
  } else if (action === "admin") {
    if (t.status !== "active") return fail("Approve them first.");
    await sql`update users set role = 'admin' where id = ${t.id}`;
  } else if (action === "employee") {
    if (self) return fail("You can't remove your own admin access. Ask another admin.");
    if (isAdminEmail(t.email)) return fail("This email is on the ADMIN_EMAILS list in Vercel, so it stays an admin. Take it off that list first.");
    await sql`update users set role = 'employee' where id = ${t.id}`;
  } else if (action === "disable") {
    if (self) return fail("You can't switch yourself off.");
    await sql`update users set status = 'disabled' where id = ${t.id}`;
    await sql`delete from push_subscriptions where user_id = ${t.id}`;
  } else if (action === "enable") {
    await sql`update users set status = 'active' where id = ${t.id}`;
  } else {
    return fail("Unknown action");
  }
  return json({ ok: true });
}, { admin: true });
