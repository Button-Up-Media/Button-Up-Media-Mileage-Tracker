import Link from "next/link";
import { requireUser } from "@/lib/session";
import { calendarReady, connection } from "@/lib/calendar";
import Cover from "@/components/Cover";
import Icon from "@/components/Icon";
import PushToggle from "@/components/PushToggle";
import InstallSteps from "@/components/InstallSteps";
import { CalendarCard, HomeEditor, NameForm, RestartSetup } from "@/components/MeForms";
import { signOutAction } from "@/app/(auth)/actions";

export const metadata = { title: "Me · Mileage" };
const iso = (d) => (d ? new Date(d).toISOString() : null);

export default async function Me() {
  const u = await requireUser();
  const cal = await connection(u.id);
  return (
    <div className="page">
      <div className="head" style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <Cover round name={u.name || u.email} color="sun" className="lg-avatar" />
        <div>
          <h1 className="md">{u.name || "You"}</h1>
          <p className="sub" style={{ marginTop: 4 }}>{u.email}{u.role === "admin" ? " · Admin" : ""}</p>
        </div>
      </div>

      {u.role === "admin" && (
        <Link className="notice" href="/admin/settings" style={{ textDecoration: "none" }}>
          <span className="ic"><Icon name="gear" /></span>
          <div style={{ flex: 1 }}><p>Admin settings</p><small>Rate per mile, payroll reminders, who gets emails</small></div>
          <Icon name="right" size={20} />
        </Link>
      )}

      <div className="panels">
        <section>
          <h2>Your name</h2>
          <NameForm name={u.name} />
        </section>

        <section>
          <h2 id="home">Home base</h2>
          <p className="small mute" style={{ marginTop: -6 }}>Trips start here unless you pick somewhere else.</p>
          <HomeEditor home={{ label: u.home_label, address: u.home_address }} />
        </section>

        <section>
          <h2 id="calendar">Google Calendar</h2>
          <CalendarCard conn={cal ? { ...cal, connected_at: iso(cal.connected_at), last_sync_at: iso(cal.last_sync_at) } : null} ready={calendarReady()} />
        </section>

        <section>
          <h2 id="notifications">Notifications</h2>
          <PushToggle />
        </section>

        <section>
          <h2 id="install">Home Screen</h2>
          <InstallSteps />
        </section>

        <section>
          <h2>Account</h2>
          <div className="btns" style={{ marginTop: 0 }}>
            <RestartSetup />
            <form action={signOutAction}>
              <button className="btn ghost" type="submit"><Icon name="out" /> Sign out</button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}
