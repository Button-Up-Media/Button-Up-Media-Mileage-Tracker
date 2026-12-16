// Rate per mile, payroll reminder schedule, sign-up approval.
import { fail, json } from "@/lib/http";
import { route } from "@/lib/api";
import { sql } from "@/lib/db";
import { getSetting, setSetting } from "@/lib/settings";

export const POST = route(async ({ user, body }) => {
  const out = {};
  if (body.rate !== undefined) {
    const rate = Math.round(Number(body.rate) * 1000) / 1000;
    if (!(rate > 0 && rate <= 5)) return fail("The rate must be between $0.01 and $5.00 a mile.");
    await setSetting("rate", { rate }, user.id);
    let applied = 0;
    if (body.applyToUnpaid) {
      const rows = await sql`update trips set rate = ${rate}, amount = round(miles * ${rate}::numeric, 2), updated_at = now()
        where status = 'submitted' returning id`;
      applied = rows.length;
    }
    await sql`insert into rate_changes (rate, changed_by, applied_to_unpaid) values (${rate}, ${user.id}, ${applied})`;
    out.rate = rate;
    out.applied = applied;
  }
  if (body.payroll) {
    const cur = await getSetting("payroll");
    const anchor = /^\d{4}-\d{2}-\d{2}$/.test(String(body.payroll.anchor || "")) ? body.payroll.anchor : cur.anchor;
    const everyDays = [7, 14].includes(Number(body.payroll.everyDays)) ? Number(body.payroll.everyDays) : cur.everyDays;
    const hour = Number.isInteger(Number(body.payroll.hour)) && body.payroll.hour >= 5 && body.payroll.hour <= 20 ? Number(body.payroll.hour) : cur.hour;
    await setSetting("payroll", { anchor, everyDays, hour }, user.id);
    out.payroll = { anchor, everyDays, hour };
  }
  if (body.signup) {
    const approval = ["outside", "all", "none"].includes(body.signup.approval) ? body.signup.approval : "outside";
    await setSetting("signup", { approval }, user.id);
    out.signup = { approval };
  }
  return json({ ok: true, ...out });
}, { admin: true });
