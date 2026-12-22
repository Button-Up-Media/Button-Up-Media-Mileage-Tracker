"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, toast } from "@/client/api";
import { installed } from "@/client/device";
import AddressSearch from "./AddressSearch";
import InstallSteps from "./InstallSteps";
import Icon from "./Icon";

export function NameForm({ name }) {
  const router = useRouter();
  const [v, setV] = useState(name || "");
  const [busy, setBusy] = useState(false);
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/api/me", { name: v });
      toast("Name saved");
      router.refresh();
    } catch (err) {
      toast(err.message, { bad: true });
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={save} style={{ display: "flex", gap: 8 }}>
      <input className="input" value={v} onChange={(e) => setV(e.target.value)} maxLength={80} aria-label="Your name" autoComplete="name" />
      {v.trim() !== (name || "") && <button className={"btn" + (busy ? " busy" : "")} type="submit">Save</button>}
    </form>
  );
}

// Home base: where trips start unless someone picks another starting point.
export function HomeEditor({ home, onSaved }) {
  const router = useRouter();
  const [editing, setEditing] = useState(!home.address);
  const [place, setPlace] = useState(null);
  const [label, setLabel] = useState(home.label || "Home");
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try {
      await api("/api/me", { home: { place, label } });
      toast("Home base saved");
      setEditing(false);
      setPlace(null);
      onSaved ? onSaved() : router.refresh();
    } catch (e) {
      toast(e.message, { bad: true });
    } finally {
      setBusy(false);
    }
  }
  if (!editing) {
    return (
      <div className="picked" style={{ animation: "none" }}>
        <span className="pin"><Icon name="home" /></span>
        <div><b>{home.label || "Home"}</b><small>{home.address}</small></div>
        <button className="btn xs dark" type="button" onClick={() => setEditing(true)}>Change</button>
      </div>
    );
  }
  return (
    <div>
      <AddressSearch value={place} onPick={setPlace} placeholder="Your home address" label="Home address" />
      {place && (
        <>
          <label className="field" style={{ marginTop: 12 }}><span>Call it</span>
            <input className="input" value={label} maxLength={40} onChange={(e) => setLabel(e.target.value)} />
          </label>
          <div className="btns">
            <button className={"btn" + (busy ? " busy" : "")} type="button" onClick={save}>Save home base</button>
            {home.address && <button className="btn ghost" type="button" onClick={() => { setEditing(false); setPlace(null); }}>Cancel</button>}
          </div>
        </>
      )}
    </div>
  );
}

const ago = (iso) => {
  if (!iso) return "not yet";
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 1 ? "just now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " days ago";
};

export function CalendarCard({ conn, ready, back = "me" }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  // Coming back from Google's screen: look again.
  useEffect(() => {
    if (conn) return;
    const on = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, [conn, router]);
  async function sync() {
    setBusy("sync");
    try {
      const d = await api("/api/calendar/sync", { force: true });
      toast(d.error ? d.error : d.added ? `Found ${d.added} new shoot${d.added === 1 ? "" : "s"}` : "Up to date");
      router.refresh();
    } catch (e) {
      toast(e.message, { bad: true });
    } finally {
      setBusy("");
    }
  }
  async function off() {
    if (!confirm("Disconnect Google Calendar? Shoot reminders stop.")) return;
    setBusy("off");
    try {
      await api("/api/calendar/disconnect", {});
      toast("Calendar disconnected");
      router.refresh();
    } catch (e) {
      toast(e.message, { bad: true });
    } finally {
      setBusy("");
    }
  }
  if (!conn) {
    return (
      <div>
        <div className="state">
          <span className="ic"><Icon name="calendar" /></span>
          <div>Not connected<small>Connect the Google Calendar you use for work. Mileage only reads events with "shoot" in the title.</small></div>
        </div>
        {ready ? (
          <a className="btn" href={`/api/calendar/connect?back=${back}`}><Icon name="calendar" /> Connect Google Calendar</a>
        ) : (
          <p className="small mute">Calendar connections aren't switched on yet. An admin needs to add the Google settings.</p>
        )}
      </div>
    );
  }
  return (
    <div>
      <div className="state">
        <span className="ic on"><Icon name="check" stroke={2.6} /></span>
        <div>Connected{conn.google_email ? " as " + conn.google_email : ""}
          <small>{conn.last_error ? conn.last_error : "Checked " + ago(conn.last_sync_at) + `. Watching for "${conn.keyword}" in event titles.`}</small>
        </div>
      </div>
      <div className="btns" style={{ marginTop: 0 }}>
        {conn.last_error ? (
          <a className="btn sm" href={`/api/calendar/connect?back=${back}`}>Connect again</a>
        ) : (
          <button className={"btn sm dark" + (busy === "sync" ? " busy" : "")} type="button" onClick={sync}><Icon name="refresh" /> Check now</button>
        )}
        <button className={"btn sm ghost" + (busy === "off" ? " busy" : "")} type="button" onClick={off}>Disconnect</button>
      </div>
    </div>
  );
}

// "Add to Home Screen" steps, for as long as this device isn't running the installed app.
export function InstallSection() {
  const [show, setShow] = useState(false);
  useEffect(() => { setShow(!installed()); }, []);
  if (!show) return null;
  return (
    <section>
      <h2 id="install">Home Screen</h2>
      <InstallSteps onInstalled={() => setShow(false)} />
    </section>
  );
}
