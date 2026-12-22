// "No drive for this one": hides a shoot from the list and stops its reminder. Undo brings it back.
import { json } from "@/lib/http";
import { route } from "@/lib/api";
import { sql } from "@/lib/db";

export const POST = route(async ({ user, body }) => {
  await sql`update calendar_events set dismissed = ${!body.undo} where user_id = ${user.id} and event_id = ${String(body.eventId || "")}`;
  return json({ ok: true });
});
