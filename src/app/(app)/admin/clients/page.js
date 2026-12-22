import Link from "next/link";
import { requireUser } from "@/lib/session";
import { clientStats, listClients } from "@/lib/clients";
import Cover from "@/components/Cover";
import Icon from "@/components/Icon";

export const metadata = { title: "Clients · Mileage" };

export default async function Clients() {
  await requireUser({ admin: true });
  const [clients, stats] = await Promise.all([listClients({ all: true }), clientStats()]);
  const trips = Object.fromEntries(stats.map((s) => [s.client_id, s.trips]));
  const active = clients.filter((c) => c.active), archived = clients.filter((c) => !c.active);
  return (
    <div className="page">
      <div className="head"><h1>Clients</h1><p className="sub">{active.length} active · these show up when people log a trip</p></div>
      <Link className="cta rise" href="/admin/clients/new">
        <span className="plus"><Icon name="plus" stroke={3} /></span>
        <div><b>New client</b><span>Name and at least one location</span></div>
      </Link>
      {active.length ? (
        <div className="grid" style={{ marginTop: 18 }}>
          {active.map((c, i) => (
            <Link key={c.id} href={`/admin/clients/${c.id}`} className="gcard rise" style={{ "--i": i, textDecoration: "none" }}>
              <Cover lg name={c.name} color={c.color} logo={c.logo} />
              <b>{c.name}</b>
              <small>{c.locations.length} location{c.locations.length === 1 ? "" : "s"} · {trips[c.id] || 0} trip{trips[c.id] === 1 ? "" : "s"}</small>
            </Link>
          ))}
        </div>
      ) : (
        <p className="empty">No clients yet. Add the first one so the team can pick it when they log a trip.</p>
      )}
      {archived.length > 0 && (
        <details className="more" style={{ marginTop: 26 }}>
          <summary>Archived ({archived.length})</summary>
          <div>
            <ul className="list">
              {archived.map((c) => (
                <li key={c.id}>
                  <Link className="row" href={`/admin/clients/${c.id}`}>
                    <Cover name={c.name} color={c.color} logo={c.logo} />
                    <div><p className="t">{c.name}</p><p className="s">{trips[c.id] || 0} trip{trips[c.id] === 1 ? "" : "s"}</p></div>
                    <Icon name="right" size={20} />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </details>
      )}
    </div>
  );
}
