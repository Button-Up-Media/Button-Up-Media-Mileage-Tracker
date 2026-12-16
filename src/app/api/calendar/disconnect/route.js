import { json } from "@/lib/http";
import { route } from "@/lib/api";
import { disconnect } from "@/lib/calendar";
import { sql } from "@/lib/db";

export const POST = route(async ({ user }) => {
  await disconnect(user.id);
  await sql`update users set setup = setup - 'calendar' where id = ${user.id}`;
  return json({ ok: true });
});
