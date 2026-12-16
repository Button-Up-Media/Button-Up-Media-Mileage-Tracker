import { requireUser } from "@/lib/session";
import { sql } from "@/lib/db";
import { isAdminEmail } from "@/lib/users";
import { TZ, count, miles, money } from "@/lib/format";
import Cover from "@/components/Cover";
import { TeamActions } from "@/components/AdminActions";

export const metadata = { title: "Team · Mileage" };

const seen = (d) => (d ? "Seen " + new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: TZ }) : "Not signed in yet");

export default async function Team() {
  const me = await requireUser({ admin: true });
  const people = await sql`select u.id, u.name, u.email, u.role, u.status, u.email_verified, u.last_seen_at, u.created_at,
      count(t.id)::int as trips, coalesce(sum(t.miles), 0)::float8 as miles, coalesce(sum(t.amount) filter (where t.status = 'submitted'), 0)::float8 as owed
    from users u left join trips t on t.user_id = u.id group by u.id order by u.role, lower(u.name)`;
  const pending = people.filter((p) => p.status === "pending");
  const active = people.filter((p) => p.status === "active");
  const off = people.filter((p) => p.status === "disabled");
  const Person = ({ p, i }) => (
    <div className="person" style={{ "--i": i }}>
      <Cover round name={p.name || p.email} color={p.role === "admin" ? "sun" : "violet"} />
      <div>
        <p className="t">{p.name || p.email} {p.role === "admin" && <span className="chip y" style={{ verticalAlign: 2 }}>Admin</span>}</p>
        <p className="s">{p.email}</p>
        <p className="s">
          {p.status === "pending" ? (p.email_verified ? "Email confirmed · " : "Email not confirmed yet · ") + "signed up " + new Date(p.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: TZ })
            : `${count(p.trips, "trip")} · ${miles(p.miles)} · ${seen(p.last_seen_at)}`}
        </p>
      </div>
      <div className="amt">{p.owed ? money(p.owed) : ""}</div>
      <div className="acts"><TeamActions id={p.id} status={p.status} role={p.role} self={p.id === me.id} listed={isAdminEmail(p.email)} /></div>
    </div>
  );
  return (
    <div className="page">
      <div className="head"><h1>Team</h1><p className="sub">{count(active.length, "person", "people")} · anyone can sign up at this app's address</p></div>
      {pending.length > 0 && (
        <>
          <h2 style={{ marginTop: 8 }}>Waiting for you <span>{pending.length}</span></h2>
          <div className="people">{pending.map((p, i) => <Person key={p.id} p={p} i={i} />)}</div>
        </>
      )}
      <h2>Active</h2>
      <div className="people">{active.map((p, i) => <Person key={p.id} p={p} i={i} />)}</div>
      {off.length > 0 && (
        <details className="more" style={{ marginTop: 26 }}>
          <summary>Switched off ({off.length})</summary>
          <div className="people">{off.map((p, i) => <Person key={p.id} p={p} i={i} />)}</div>
        </details>
      )}
    </div>
  );
}
