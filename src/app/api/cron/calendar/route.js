// Vercel cron, every 15 minutes: refresh everyone's connected calendars, then send the "log your drive" reminders.
import { cronAllowed, json } from "@/lib/http";
import { sql } from "@/lib/db";
import { sendShootReminders, syncCalendar } from "@/lib/calendar";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req) {
  if (!cronAllowed(req)) return json({ error: "Not allowed" }, 401);
  const people = await sql`select c.user_id from calendar_connections c join users u on u.id = c.user_id
    where u.status = 'active' and (c.last_sync_at is null or c.last_sync_at < now() - interval '10 minutes')
    order by c.last_sync_at nulls first limit 60`;
  let synced = 0;
  for (let i = 0; i < people.length; i += 6) {
    await Promise.all(people.slice(i, i + 6).map(async (p) => {
      try {
        await syncCalendar(p.user_id);
        synced++;
      } catch (e) {
        console.error("cron sync:", p.user_id, String(e.message || e).slice(0, 160));
      }
    }));
  }
  const reminded = await sendShootReminders();
  return json({ ok: true, synced, reminded });
}
