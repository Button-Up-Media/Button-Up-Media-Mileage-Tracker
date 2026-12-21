import Link from "next/link";
import { requireUser } from "@/lib/session";
import { listTrips } from "@/lib/trips";
import { clientColors, listClients } from "@/lib/clients";
import { sql } from "@/lib/db";
import { TZ, count, miles, money, todayIn } from "@/lib/format";
import TripRow from "@/components/TripRow";
import { TripFilters } from "@/components/AdminActions";

export const metadata = { title: "All trips · Mileage" };

const month = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

export default async function AdminTrips({ searchParams }) {
  await requireUser({ admin: true });
  const sp = await searchParams;
  const user = sp?.user ? String(sp.user) : null;
  const client = sp?.client ? String(sp.client) : null;
  const status = sp?.show === "owed" ? "submitted" : sp?.show === "paid" ? "paid" : null;
  const [trips, people, clients, colors] = await Promise.all([
    listTrips({ userId: user, clientId: client, status, limit: 200 }),
    sql`select id, name, email from users where status <> 'pending' order by lower(name)`,
    listClients({ all: true }),
    clientColors(),
  ]);
  const today = todayIn(TZ);
  const q = (show) => {
    const p = new URLSearchParams();
    if (user) p.set("user", user);
    if (client) p.set("client", client);
    if (show) p.set("show", show);
    return "/admin/trips" + (p.toString() ? "?" + p : "");
  };
  const total = trips.reduce((a, t) => a + t.amount, 0), totalMiles = trips.reduce((a, t) => a + t.miles, 0);
  const groups = [];
  for (const t of trips) {
    const m = month(t.trip_date);
    if (groups.at(-1)?.m !== m) groups.push({ m, list: [], miles: 0, amount: 0 });
    const g = groups.at(-1);
    g.list.push(t);
    g.miles += t.miles;
    g.amount += t.amount;
  }
  let i = 0;
  return (
    <div className="page">
      <div className="head"><h1>All trips</h1><p className="sub">{trips.length === 200 ? "200+ trips" : count(trips.length, "trip")} · {miles(totalMiles)} · {money(total)}</p></div>
      <TripFilters people={people} clients={clients} user={user} client={client} />
      <nav className="seg" aria-label="Show">
        <Link href={q("")} aria-current={!status ? "page" : undefined}>All</Link>
        <Link href={q("owed")} aria-current={status === "submitted" ? "page" : undefined}>Owed</Link>
        <Link href={q("paid")} aria-current={status === "paid" ? "page" : undefined}>Paid</Link>
      </nav>
      {groups.map((g) => (
        <section key={g.m}>
          <p className="group" style={{ display: "flex", justifyContent: "space-between" }}><span>{g.m}</span><span>{miles(g.miles)} · {money(g.amount)}</span></p>
          <ul className="list wide">
            {g.list.map((t) => <TripRow key={t.id} t={t} i={i++} who colors={colors} today={today} href={`/admin/trips/${t.id}`} />)}
          </ul>
        </section>
      ))}
      {!trips.length && <p className="empty">No trips match.</p>}
    </div>
  );
}
