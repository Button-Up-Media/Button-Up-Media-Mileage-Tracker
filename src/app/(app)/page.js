import Link from "next/link";
import { requireUser } from "@/lib/session";
import { listTrips, totalsFor } from "@/lib/trips";
import { calendarReady, connection, etHour, shootsFor } from "@/lib/calendar";
import { nextPayday } from "@/lib/payroll";
import { clientLooks } from "@/lib/clients";
import { TZ, dayLabel, firstName, greeting, logoUrl, miles, money, relDay, todayIn } from "@/lib/format";
import Icon from "@/components/Icon";
import Cover from "@/components/Cover";
import TripRow from "@/components/TripRow";
import { CalendarSync, SetupNudges, ShootCard } from "@/components/HomeHelpers";

export const metadata = { title: "Mileage" };

const clock = (iso) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: TZ });

export default async function Home() {
  const u = await requireUser();
  const today = todayIn(TZ);
  const [totals, recent, shoots, cal, payday, looks] = await Promise.all([
    totalsFor(u.id), listTrips({ userId: u.id, limit: 6 }), shootsFor(u.id), connection(u.id), nextPayday(), clientLooks(),
  ]);
  const toLog = shoots.filter((s) => s.day <= today);
  const coming = shoots.filter((s) => s.day > today);
  return (
    <div className="page">
      <div className="head">
        <h1>{greeting(etHour())}, {firstName(u.name)}.</h1>
      </div>

      <div className="split">
      <div className="split-a">
      <Link className="cta rise" href="/log" style={{ "--i": 0 }}>
        <span className="plus"><Icon name="plus" stroke={3} /></span>
        <div><b>Log a trip</b><span>Where did you drive for work?</span></div>
      </Link>

      <SetupNudges calendar={!cal && calendarReady()} />

      {toLog.length > 0 && (
        <>
          <h2>Shoots to log <span>{toLog.length}</span></h2>
          <div className="scroller">
            {toLog.map((s, i) => (
              <ShootCard key={s.event_id} i={i} id={s.event_id} title={s.title}
                when={relDay(s.day, today) + (s.starts_at && !s.all_day ? " · " + clock(s.starts_at) : "")}
                name={s.client_name || s.title} color={s.client_color || "sun"} logo={logoUrl(s.client_id, s.client_logo_v)} />
            ))}
          </div>
        </>
      )}

      <h2 style={toLog.length ? undefined : { marginTop: 24 }}>Your next check</h2>
      <div className="slab rise" style={{ "--i": 1 }}>
        <p className="eyebrow">Owed for miles · payday {payday.today ? "today" : dayLabel(payday.date)}</p>
        <span className="big">{money(totals.unpaid_amount)}</span>
        <div className="row2">
          <div>{miles(totals.unpaid_miles)}</div>
          <span>{totals.unpaid_trips} trip{totals.unpaid_trips === 1 ? "" : "s"} not paid yet</span>
        </div>
      </div>
      <div className="stats rise" style={{ "--i": 2 }}>
        <div className="stat"><b>{miles(totals.year_miles, false)}</b><span>Miles this year</span></div>
        <div className="stat"><b>{money(totals.year_amount)}</b><span>Earned for driving this year</span></div>
      </div>
      </div>

      <div className="split-b">

      <h2>Recent trips {recent.length > 0 && <Link href="/trips">See all</Link>}</h2>
      {recent.length ? (
        <ul className="list">
          {recent.map((t, i) => <TripRow key={t.id} t={t} i={i} looks={looks} today={today} href={`/trips/${t.id}`} />)}
        </ul>
      ) : (
        <p className="empty">No trips yet. Your first one takes about 20 seconds.</p>
      )}

      {coming.length > 0 && (
        <>
          <h2>Coming up</h2>
          <ul className="list">
            {coming.slice(0, 4).map((s, i) => (
              <li key={s.event_id} className="row rise" style={{ "--i": i }}>
                <Cover name={s.client_name || s.title} color={s.client_color || "sun"} logo={logoUrl(s.client_id, s.client_logo_v)} />
                <div><p className="t">{s.title}</p><p className="s">{relDay(s.day, today)}{s.starts_at && !s.all_day ? " · " + clock(s.starts_at) : ""}</p></div>
                <span />
              </li>
            ))}
          </ul>
        </>
      )}

      {cal && <CalendarSync />}
      </div>
      </div>
    </div>
  );
}
