// Payroll: miles are owed until an admin marks them paid. Every other Thursday (from Thu Dec 24, 2026) the admins
// get an email and a push listing what's owed, so the miles make it onto that round of paychecks.
import { sql } from "./db.js";
import { getSetting } from "./settings.js";
import { adminsToNotify } from "./users.js";
import { sendMail } from "./mail.js";
import { payrollEmail } from "./emails.js";
import { notify } from "./push.js";
import { etHour } from "./calendar.js";
import { TZ, addDays, daysBetween, money, todayIn } from "./format.js";
import { newId } from "./secure.js";

export function isPayday(cfg, ymd) {
  const n = daysBetween(cfg.anchor, ymd);
  return n >= 0 && n % cfg.everyDays === 0;
}

// The next `count` paydays on or after `from`.
export function paydays(cfg, from, count = 4) {
  let n = daysBetween(cfg.anchor, from);
  let first = n <= 0 ? cfg.anchor : addDays(cfg.anchor, Math.ceil(n / cfg.everyDays) * cfg.everyDays);
  return Array.from({ length: count }, (_, i) => addDays(first, i * cfg.everyDays));
}

export async function nextPayday() {
  const cfg = await getSetting("payroll");
  const today = todayIn(TZ);
  const [d] = paydays(cfg, today, 1);
  // Today's reminder has gone out already: the next one is two weeks on.
  if (d === today && etHour() >= cfg.hour) return { date: d, today: true };
  return { date: d, today: d === today };
}

export async function unpaidByPerson() {
  const rows = await sql`select u.id as user_id, u.name, u.email, count(t.id)::int as trips,
      coalesce(sum(t.miles), 0)::float8 as miles, coalesce(sum(t.amount), 0)::float8 as amount,
      min(t.trip_date)::text as first_day, max(t.trip_date)::text as last_day
    from trips t join users u on u.id = t.user_id where t.status = 'submitted'
    group by u.id, u.name, u.email order by sum(t.amount) desc`;
  return rows;
}

export async function sendPayrollNotice({ base, force = false } = {}) {
  const cfg = await getSetting("payroll");
  const today = todayIn(TZ);
  let runDate = today;
  if (!force) {
    if (!isPayday(cfg, today)) return { skipped: "not payday" };
    if (etHour() < cfg.hour) return { skipped: "too early" };
    const ins = await sql`insert into payroll_notices (run_date) values (${today}) on conflict (run_date) do nothing returning run_date`;
    if (!ins[0]) return { skipped: "already sent" };
  } else {
    runDate = paydays(cfg, today, 1)[0];
  }
  const people = await unpaidByPerson();
  const url = base + "/admin";
  const mail = payrollEmail({ runDate, people, url });
  const emailTo = (await adminsToNotify("payrollEmail")).map((a) => a.email);
  const pushTo = await adminsToNotify("payrollPush");
  const total = people.reduce((a, p) => a + p.amount, 0);
  const [m] = await Promise.all([
    sendMail({ to: emailTo, ...mail }),
    ...pushTo.map((a) => notify(a.id, {
      title: "Payroll day: add mileage",
      body: people.length ? `${money(total)} owed to ${people.length} ${people.length === 1 ? "person" : "people"}. Tap to review and mark paid.` : "Nobody has unpaid miles this time.",
      url: "/admin",
      item: force ? "" : "payroll:" + runDate,
    }, { test: force })),
  ]);
  if (!force) await sql`update payroll_notices set summary = ${JSON.stringify({ people: people.length, total })}::jsonb where run_date = ${today}`;
  return { sent: true, emailed: m.sent ? emailTo.length : 0, people: people.length, total };
}

// Marks every unpaid trip (or one person's) as paid, as one payout. One statement, so it's all or nothing.
export async function markPaid({ by, userId = null }) {
  const id = newId();
  const rows = await sql`with t as (
      select id, miles, amount from trips where status = 'submitted' and (${userId}::text is null or user_id = ${userId}) for update
    ), p as (
      insert into payouts (id, created_by, user_id, trip_count, total_miles, total_amount)
      select ${id}, ${by}, ${userId}, count(*), coalesce(sum(miles), 0), coalesce(sum(amount), 0) from t having count(*) > 0
      returning id, trip_count, total_amount::float8
    )
    update trips set status = 'paid', payout_id = (select id from p), updated_at = now()
    where id in (select id from t) and exists (select 1 from p)
    returning (select trip_count from p) as trips, (select total_amount from p) as amount`;
  return rows[0] ? { id, trips: rows[0].trips, amount: rows[0].amount } : { id: null, trips: 0, amount: 0 };
}

export async function undoPayout(id) {
  await sql`update trips set status = 'submitted', payout_id = null, updated_at = now() where payout_id = ${id}`;
  await sql`delete from payouts where id = ${id}`;
}

export async function recentPayouts(limit = 6) {
  return sql`select p.id, p.trip_count, p.total_miles::float8 as total_miles, p.total_amount::float8 as total_amount, p.created_at,
      a.name as by_name, u.name as person_name
    from payouts p left join users a on a.id = p.created_by left join users u on u.id = p.user_id
    order by p.created_at desc limit ${limit}`;
}
