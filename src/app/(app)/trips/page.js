import Link from "next/link";
import { requireUser } from "@/lib/session";
import { listTrips, totalsFor } from "@/lib/trips";
import { clientColors } from "@/lib/clients";
import { TZ, miles, money, todayIn } from "@/lib/format";
import TripRow from "@/components/TripRow";

export const metadata = { title: "My trips · Mileage" };

const month = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

export default async function Trips({ searchParams }) {
  const u = await requireUser();
  const sp = await searchParams;
  const status = sp?.show === "owed" ? "submitted" : sp?.show === "paid" ? "paid" : null;
  const [trips, totals, colors] = await Promise.all([listTrips({ userId: u.id, status, limit: 200 }), totalsFor(u.id), clientColors()]);
  const today = todayIn(TZ);
  const groups = [];
  for (const t of trips) {
    const m = month(t.trip_date);
    if (groups.at(-1)?.m !== m) groups.push({ m, list: [] });
    groups.at(-1).list.push(t);
  }
  let i = 0;
  return (
    <div className="page">
      <div className="head"><h1>Trips</h1><p className="sub">{totals.all_trips} logged · {money(totals.unpaid_amount)} owed for {miles(totals.unpaid_miles)}</p></div>
      <nav className="seg" aria-label="Show">
        <Link href="/trips" aria-current={!status ? "page" : undefined}>All</Link>
        <Link href="/trips?show=owed" aria-current={status === "submitted" ? "page" : undefined}>Owed</Link>
        <Link href="/trips?show=paid" aria-current={status === "paid" ? "page" : undefined}>Paid</Link>
      </nav>
      {groups.map((g) => (
        <section key={g.m}>
          <p className="group">{g.m}</p>
          <ul className="list wide">
            {g.list.map((t) => <TripRow key={t.id} t={t} i={i++} colors={colors} today={today} href={`/trips/${t.id}`} />)}
          </ul>
        </section>
      ))}
      {!trips.length && <p className="empty">{status ? "Nothing here." : "No trips yet."} <Link href="/log">Log one</Link></p>}
    </div>
  );
}
