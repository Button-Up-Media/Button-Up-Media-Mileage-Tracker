// Vercel cron, hourly on Thursdays: on payday (every other Thursday from Dec 24, 2026) at 9 AM Eastern,
// email and push the admins what's owed. Goes out once per payday, however often this runs.
import { appUrl, cronAllowed, json } from "@/lib/http";
import { sendPayrollNotice } from "@/lib/payroll";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(req) {
  if (!cronAllowed(req)) return json({ error: "Not allowed" }, 401);
  return json(await sendPayrollNotice({ base: appUrl(req) }));
}
