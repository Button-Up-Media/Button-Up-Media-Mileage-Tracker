// The app asks for a fresh look at the calendar when it opens (at most every 10 minutes).
import { json } from "@/lib/http";
import { route } from "@/lib/api";
import { connection, syncCalendar } from "@/lib/calendar";

export const POST = route(async ({ user, body }) => {
  const c = await connection(user.id);
  if (!c) return json({ added: 0, connected: false });
  if (!body.force && c.last_sync_at && Date.now() - new Date(c.last_sync_at).getTime() < 10 * 60000) return json({ added: 0, fresh: true });
  try {
    return json(await syncCalendar(user.id));
  } catch (e) {
    console.error("calendar sync:", String(e.message || e).slice(0, 200));
    return json({ added: 0, error: "Couldn't reach Google Calendar" });
  }
});
