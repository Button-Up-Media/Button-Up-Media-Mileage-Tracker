import Link from "next/link";
import { requireUser } from "@/lib/session";
import { nextPayday, recentPayouts, unpaidByPerson } from "@/lib/payroll";
import { currentRate } from "@/lib/settings";
import { listTrips } from "@/lib/trips";
import { clientColors } from "@/lib/clients";
import { sql } from "@/lib/db";
import { TZ, count, dayLabel, daysBetween, miles, money, rateText, todayIn } from "@/lib/format";
import Cover from "@/components/Cover";
import Icon from "@/components/Icon";
import TripRow from "@/components/TripRow";
import { PayButton, UndoPayout } from "@/components/AdminActions";

export const metadata = { title: "Payroll · Mileage" };

export default async function AdminHome() {
  await requireUser({ admin: true });
  const today = todayIn(TZ);
  const [people, payday, rate, recent, payouts, pending, colors] = await Promise.all([
    unpaidByPerson(), nextPayday(), currentRate(), listTrips({ limit: 8 }), recentPayouts(5),
    sql`select count(*)::int as n from users where status = 'pending'`, clientColors(),
  ]);
  const total = people.reduce((a, p) => a + p.amount, 0);
  const totalMiles = people.reduce((a, p) => a + p.miles, 0);
  const trips = people.reduce((a, p) => a + p.trips, 0);
  const inDays = daysBetween(today, payday.date);
  return (
    <div className="page">
      <div className="head">
        <h1>Payroll</h1>
        <p className="sub">
          Payday {payday.today ? "is today" : `${dayLabel(payday.date)}, in ${inDays} day${inDays === 1 ? "" : "s"}`} · <Link href="/admin/settings">{rateText(rate)}</Link>
        </p>
      </div>

      <div className="split">
      <div className="split-a">
      {pending[0].n > 0 && (
        <Link className="notice rise" href="/admin/team" style={{ textDecoration: "none" }}>
          <span className="ic"><Icon name="people" /></span>
          <div style={{ flex: 1 }}><p>{pending[0].n} waiting for approval</p><small>New accounts that need your OK</small></div>
          <Icon name="right" size={20} />
        </Link>
      )}

      <div className="slab rise" style={{ "--i": 1 }}>
        <p className="eyebrow">Owed for miles</p>
        <span className="big">{money(total)}</span>
        <div className="row2">
          <div>{miles(totalMiles)}</div>
          <span>{trips} trip{trips === 1 ? "" : "s"} · {people.length} {people.length === 1 ? "person" : "people"}</span>
        </div>
      </div>
      {people.length > 0 && <PayButton amount={total} block />}
      </div>

      <div className="split-b">

      <h2>By person</h2>
      {people.length ? (
        <div className="people">
          {people.map((p, i) => (
            <div className="person" key={p.user_id} style={{ "--i": i }}>
              <Cover round name={p.name || p.email} color="sun" />
              <div>
                <p className="t">{p.name || p.email}</p>
                <p className="s">{p.trips} trip{p.trips === 1 ? "" : "s"} · {miles(p.miles)} · {dayLabel(p.first_day)}{p.first_day !== p.last_day ? " to " + dayLabel(p.last_day) : ""}</p>
              </div>
              <div className="amt">{money(p.amount)}</div>
              <div className="acts">
                <Link className="btn xs dark" href={`/admin/trips?user=${p.user_id}&show=owed`}>See trips</Link>
                <PayButton userId={p.user_id} name={p.name || p.email} amount={p.amount} />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="empty">Nobody is owed anything right now.</p>
      )}

      <h2>Latest trips <Link href="/admin/trips">All trips</Link></h2>
      {recent.length ? (
        <ul className="list">
          {recent.map((t, i) => <TripRow key={t.id} t={t} i={i} who colors={colors} today={today} href={`/admin/trips/${t.id}`} />)}
        </ul>
      ) : (
        <p className="empty">No trips logged yet.</p>
      )}

      {payouts.length > 0 && (
        <>
          <h2>Past payouts</h2>
          <ul className="list">
            {payouts.map((p, i) => (
              <li key={p.id} className="row rise" style={{ "--i": i }}>
                <Cover icon="dollar" />
                <div>
                  <p className="t">{money(p.total_amount)} · {p.person_name || "Everyone"}</p>
                  <p className="s">{new Date(p.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: TZ })} · {count(p.trip_count, "trip")} · {miles(p.total_miles)}{p.by_name ? " · by " + p.by_name : ""}</p>
                </div>
                <UndoPayout id={p.id} />
              </li>
            ))}
          </ul>
        </>
      )}
      </div>
      </div>
    </div>
  );
}
