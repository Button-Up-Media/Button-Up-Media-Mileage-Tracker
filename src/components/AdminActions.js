"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api, toast } from "@/client/api";
import { squareLogo } from "@/client/logo";
import { COLORS, money, rateText } from "@/lib/format";
import AddressSearch from "./AddressSearch";
import Cover from "./Cover";
import Icon from "./Icon";

function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  // "leave" is where to go once it worked ({ to, replace }); without it the page just reloads its numbers.
  // Leaving goes first and refreshes second: the next page may have been loaded ahead of time, before this change,
  // and a refresh started before a move is dropped by the router.
  const run = async (key, fn, ok, leave) => {
    setBusy(key);
    try {
      const r = await fn();
      if (ok) toast(typeof ok === "function" ? ok(r) : ok);
      if (leave) router[leave.replace ? "replace" : "push"](leave.to);
      router.refresh();
      return r;
    } catch (e) {
      toast(e.message, { bad: true });
    } finally {
      setBusy("");
    }
  };
  return { busy, run, router };
}

// ---------- payroll ----------

export function PayButton({ userId = null, name = "", amount, block = false }) {
  const { busy, run } = useAction();
  const who = userId ? name : "everyone";
  return (
    <button className={"btn " + (userId ? "xs" : block ? "block" : "") + (busy ? " busy" : "")} type="button" disabled={!amount}
      onClick={() => confirm(`Mark ${money(amount)} as paid for ${who}? Their unpaid trips move to Paid.`) &&
        run("pay", () => api("/api/admin/payouts", { userId }), (r) => (r.trips ? `Marked ${r.trips} trip${r.trips === 1 ? "" : "s"} paid` : "Nothing to pay"))}>
      <Icon name="check" stroke={2.6} /> {userId ? "Paid" : "Mark all paid"}
    </button>
  );
}

export function UndoPayout({ id }) {
  const { busy, run } = useAction();
  return (
    <button className={"btn xs ghost" + (busy ? " busy" : "")} type="button"
      onClick={() => confirm("Undo this payout? Its trips go back to owed.") && run("undo", () => api(`/api/admin/payouts/${id}`, {}, "DELETE"), "Payout undone")}>
      <Icon name="undo" /> Undo
    </button>
  );
}

// ---------- trips ----------

export function TripFilters({ people, clients, user, client }) {
  const { router } = useAction();
  const go = (patch) => {
    const q = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(patch)) v ? q.set(k, v) : q.delete(k);
    router.push("/admin/trips" + (q.toString() ? "?" + q : ""));
  };
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, margin: "0 0 12px" }}>
      <select className="input" value={user || ""} onChange={(e) => go({ user: e.target.value })} aria-label="Person">
        <option value="">Everyone</option>
        {people.map((p) => <option key={p.id} value={p.id}>{p.name || p.email}</option>)}
      </select>
      <select className="input" value={client || ""} onChange={(e) => go({ client: e.target.value })} aria-label="Client">
        <option value="">All clients</option>
        {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
    </div>
  );
}

export function TripEditor({ t }) {
  const { busy, run, router } = useAction();
  const [m, setM] = useState(String(t.miles));
  const [date, setDate] = useState(t.trip_date);
  const [note, setNote] = useState(t.edit_note || "");
  const [status, setStatus] = useState(t.status);
  const miles = Math.round((Number(m) || 0) * 10) / 10;
  const changed = miles !== Number(t.miles) || date !== t.trip_date || note !== (t.edit_note || "") || status !== t.status;
  return (
    <div className="card" style={{ marginTop: 18 }}>
      <h3>Adjust</h3>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <label className="field"><span>Miles</span>
          <input className="input" type="number" inputMode="decimal" step="0.1" min="0" max="5000" value={m} onChange={(e) => setM(e.target.value)} />
        </label>
        <label className="field"><span>Day</span>
          <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
      </div>
      <label className="field"><span>Status</span>
        <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="submitted">Owed</option>
          <option value="paid">Paid</option>
        </select>
      </label>
      <label className="field"><span>Why (the employee sees this)</span>
        <input className="input" value={note} maxLength={300} placeholder="Like: took the highway, not the long way" onChange={(e) => setNote(e.target.value)} />
      </label>
      <p className="small mute" style={{ fontWeight: 650 }}>Pays {money(miles * Number(t.rate))} at {rateText(t.rate)}.</p>
      <div className="btns">
        <button className={"btn" + (busy === "save" ? " busy" : "")} type="button" disabled={!changed}
          onClick={() => run("save", () => api(`/api/trips/${t.id}`, { miles, date, editNote: note, status }, "PATCH"), "Trip saved")}>Save changes</button>
        <button className={"btn danger" + (busy === "del" ? " busy" : "")} type="button"
          onClick={async () => {
            if (!confirm("Delete this trip for good?")) return;
            await run("del", () => api(`/api/trips/${t.id}`, {}, "DELETE"), "Trip deleted", { to: "/admin/trips", replace: true });
          }}><Icon name="trash" /> Delete</button>
      </div>
    </div>
  );
}

// ---------- clients ----------

export function ClientForm({ client }) {
  const { busy, run, router } = useAction();
  const [name, setName] = useState(client?.name || "");
  const [color, setColor] = useState(client?.color || "sun");
  const [notes, setNotes] = useState(client?.notes || "");
  // The logo on screen, and what to send: nothing (leave it), a new picture, or null (take it off).
  const [logo, setLogo] = useState(client?.logo || null);
  const [logoSend, setLogoSend] = useState(undefined);
  const pickLogo = useRef(null);
  const [locs, setLocs] = useState(() => (client?.locations?.length
    ? client.locations.map((l) => ({ key: l.id, id: l.id, label: l.label, address: l.address, place: null }))
    : [{ key: "n0", id: null, label: "", address: "", place: null }]));
  const setLoc = (key, patch) => setLocs((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const ready = name.trim() && locs.length && locs.every((l) => l.place || l.address);

  async function save() {
    const body = {
      name, color, notes, logo: logoSend,
      locations: locs.filter((l) => l.place || l.address).map((l) => (l.place ? { id: l.id, label: l.label, place: l.place } : { id: l.id, label: l.label })),
    };
    await run("save", () => (client ? api(`/api/admin/clients/${client.id}`, body, "PATCH") : api("/api/admin/clients", body)), client ? "Client saved" : "Client added", { to: "/admin/clients" });
  }

  return (
    <div>
      <div style={{ display: "flex", gap: 14, alignItems: "center", margin: "0 0 18px" }}>
        <div style={{ width: 96, flex: "none" }}><Cover lg name={name || "?"} color={color} logo={logo} /></div>
        <div className="logopick">
          <input ref={pickLogo} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml,image/*" hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              try {
                const pic = await squareLogo(f);
                setLogo(pic);
                setLogoSend(pic);
              } catch (err) {
                toast(err.message, { bad: true });
              }
            }} />
          <div className="btns">
            <button className="btn sm dark" type="button" onClick={() => pickLogo.current?.click()}><Icon name="plus" size={18} /> {logo ? "Change logo" : "Add logo"}</button>
            {logo && <button className="btn sm ghost" type="button" onClick={() => { setLogo(null); setLogoSend(null); }}>Remove</button>}
          </div>
          <p className="small mute">{logo ? "This shows wherever the client does." : "A square logo works best. Without one, the tile shows the initials on the colour below."}</p>
        </div>
      </div>
      <div className="swatches" role="group" aria-label={logo ? "Colour (used on the trip route)" : "Colour"} style={{ margin: "0 0 18px" }}>
        {COLORS.map((c) => (
          <button key={c} type="button" className={"c-" + c} aria-pressed={color === c} aria-label={c} onClick={() => setColor(c)} />
        ))}
      </div>
      <label className="field"><span>Client name</span>
        <input className="input" value={name} maxLength={80} placeholder="Brewing Buddha" onChange={(e) => setName(e.target.value)} autoFocus={!client} />
      </label>
      <p className="small mute" style={{ marginTop: -6 }}>Name it the way it shows up on calendars, so "Brewing Buddha shoot" finds it.</p>

      <h2 style={{ marginTop: 24 }}>Locations <span>{locs.length}</span></h2>
      <div className="locs">
        {locs.map((l, i) => (
          <div className="loc" key={l.key}>
            <div className="lh">
              <b>Location {i + 1}</b>
              {locs.length > 1 && (
                <button className="icon-btn" type="button" style={{ width: 36, height: 36 }} aria-label="Remove location"
                  onClick={() => setLocs((ls) => ls.filter((x) => x.key !== l.key))}><Icon name="trash" size={18} /></button>
              )}
            </div>
            <input className="input" value={l.label} maxLength={60} placeholder="Name (optional), like Downtown or Studio"
              onChange={(e) => setLoc(l.key, { label: e.target.value })} aria-label="Location name" />
            {l.place || !l.address ? (
              <AddressSearch value={l.place} onPick={(p) => setLoc(l.key, { place: p, label: l.label || (p && p.name && p.name !== p.address.split(",")[0] ? p.name : l.label) })}
                placeholder="Search the address" label="Address" />
            ) : (
              <div className="picked" style={{ animation: "none" }}>
                <span className="pin"><Icon name="pin" /></span>
                <div><b>{l.address.split(",")[0]}</b><small>{l.address}</small></div>
                <button className="btn xs dark" type="button" onClick={() => setLoc(l.key, { address: "", place: null })}>Change</button>
              </div>
            )}
          </div>
        ))}
      </div>
      <button className="btn dark" type="button" onClick={() => setLocs((ls) => [...ls, { key: "n" + Date.now(), id: null, label: "", address: "", place: null }])}>
        <Icon name="plus" /> Add another location
      </button>

      <label className="field" style={{ marginTop: 22 }}><span>Notes (admins only)</span>
        <textarea className="input" value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} placeholder="Parking, contact, anything useful" />
      </label>

      <div className="btns" style={{ marginTop: 18 }}>
        <button className={"btn" + (busy === "save" ? " busy" : "")} type="button" disabled={!ready} onClick={save}>{client ? "Save client" : "Add client"}</button>
        {client && (
          <button className={"btn ghost" + (busy === "arch" ? " busy" : "")} type="button"
            onClick={async () => {
              await run("arch", () => api(`/api/admin/clients/${client.id}`, { active: !client.active }, "PATCH"), client.active ? "Client archived" : "Client is back", { to: "/admin/clients" });
            }}>{client.active ? "Archive" : "Bring back"}</button>
        )}
      </div>
      {!ready && <p className="small mute" style={{ marginTop: 10 }}>Every client needs a name and at least one location picked from the search.</p>}
    </div>
  );
}

// ---------- team ----------

export function TeamActions({ id, status, role, self, listed }) {
  const { busy, run } = useAction();
  const act = (action, ok, ask) => () => (!ask || confirm(ask)) && run(action, () => api(`/api/admin/users/${id}`, { action }), ok);
  const b = (action) => "btn xs " + (busy === action ? " busy" : "");
  if (status === "pending") {
    return (
      <>
        <button className={b("approve")} type="button" onClick={act("approve", "Approved")}><Icon name="check" stroke={2.6} /> Approve</button>
        <button className={b("decline") + " ghost"} type="button" onClick={act("decline", "Turned away", "Turn this person away?")}>Decline</button>
      </>
    );
  }
  if (status === "disabled") return <button className={b("enable") + " dark"} type="button" onClick={act("enable", "Switched back on")}>Switch on</button>;
  return (
    <>
      {role === "admin" ? (
        !self && !listed && <button className={b("employee") + " dark"} type="button" onClick={act("employee", "No longer an admin", "Remove admin access?")}>Remove admin</button>
      ) : (
        <button className={b("admin") + " dark"} type="button" onClick={act("admin", "Now an admin", "Make this person an admin? They'll see everyone's trips and can change the rate.")}>Make admin</button>
      )}
      {!self && <button className={b("disable") + " ghost"} type="button" onClick={act("disable", "Switched off", "Switch this person off? They can't sign in until you switch them back on. Their trips stay.")}>Switch off</button>}
    </>
  );
}

// ---------- settings ----------

export function RateEditor({ rate, owed }) {
  const { busy, run } = useAction();
  const [v, setV] = useState(Number(rate).toFixed(2));
  const [apply, setApply] = useState(false);
  const n = Math.round(Number(v) * 1000) / 1000;
  const bump = (d) => setV((Math.max(0.01, Math.round((Number(v) + d) * 100) / 100)).toFixed(2));
  return (
    <div>
      <div className="rate">
        <button className="icon-btn" type="button" onClick={() => bump(-0.01)} aria-label="Lower by a cent"><Icon name="down" /></button>
        <div className="val"><span>$</span><input type="number" inputMode="decimal" step="0.01" min="0.01" max="5" value={v} onChange={(e) => setV(e.target.value)} aria-label="Dollars per mile" /><span>/mi</span></div>
        <button className="icon-btn" type="button" onClick={() => bump(0.01)} aria-label="Raise by a cent"><Icon name="up" /></button>
      </div>
      <label className="toggle">
        <div><b>Use it for owed trips too</b><small>{owed} trip{owed === 1 ? "" : "s"} not paid yet. Off: only new trips get the new rate.</small></div>
        <input type="checkbox" checked={apply} onChange={(e) => setApply(e.target.checked)} />
        <span className="sw" aria-hidden="true" />
      </label>
      <div className="btns">
        <button className={"btn" + (busy === "rate" ? " busy" : "")} type="button" disabled={!(n > 0) || (n === Number(rate) && !apply)}
          onClick={() => run("rate", () => api("/api/admin/settings", { rate: n, applyToUnpaid: apply }), (r) => `Rate is now ${rateText(r.rate)}${r.applied ? `, ${r.applied} owed trips updated` : ""}`)}>
          Save rate
        </button>
      </div>
    </div>
  );
}

export function PayrollEditor({ cfg }) {
  const { busy, run } = useAction();
  const [anchor, setAnchor] = useState(cfg.anchor);
  const [every, setEvery] = useState(String(cfg.everyDays));
  const [hour, setHour] = useState(String(cfg.hour));
  const changed = anchor !== cfg.anchor || Number(every) !== cfg.everyDays || Number(hour) !== cfg.hour;
  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <label className="field"><span>First payday</span>
          <input className="input" type="date" value={anchor} onChange={(e) => setAnchor(e.target.value)} />
        </label>
        <label className="field"><span>Repeats</span>
          <select className="input" value={every} onChange={(e) => setEvery(e.target.value)}>
            <option value="14">Every other week</option>
            <option value="7">Every week</option>
          </select>
        </label>
      </div>
      <label className="field"><span>Reminder time (Eastern)</span>
        <select className="input" value={hour} onChange={(e) => setHour(e.target.value)}>
          {Array.from({ length: 16 }, (_, i) => i + 5).map((h) => <option key={h} value={h}>{(h % 12 || 12) + (h < 12 ? " AM" : " PM")}</option>)}
        </select>
      </label>
      <div className="btns">
        <button className={"btn" + (busy === "save" ? " busy" : "")} type="button" disabled={!changed}
          onClick={() => run("save", () => api("/api/admin/settings", { payroll: { anchor, everyDays: Number(every), hour: Number(hour) } }), "Schedule saved")}>Save schedule</button>
        <button className={"btn dark" + (busy === "test" ? " busy" : "")} type="button"
          onClick={() => run("test", () => api("/api/admin/test", { kind: "payroll" }), (r) => (r.emailed ? `Sent to ${r.emailed} admin${r.emailed === 1 ? "" : "s"}` : "Sent the push. Email isn't set up yet."))}>
          Send it now
        </button>
      </div>
    </div>
  );
}

export function SignupEditor({ approval }) {
  const { busy, run } = useAction();
  return (
    <label className="field"><span>Who needs an admin's OK</span>
      <select className={"input" + (busy ? " busy" : "")} defaultValue={approval}
        onChange={(e) => run("s", () => api("/api/admin/settings", { signup: { approval: e.target.value } }), "Saved")}>
        <option value="outside">Accounts outside @buttonupmedia.com</option>
        <option value="all">Everyone new</option>
        <option value="none">Nobody (anyone can sign up)</option>
      </select>
    </label>
  );
}

export function AdminPrefs({ prefs }) {
  const { run } = useAction();
  const [p, setP] = useState({ tripEmail: true, tripPush: true, payrollEmail: true, payrollPush: true, ...prefs });
  const flip = (k) => (e) => {
    const v = e.target.checked;
    setP((x) => ({ ...x, [k]: v }));
    run(k, () => api("/api/me", { prefs: { [k]: v } }));
  };
  const rows = [
    ["tripEmail", "Email me each new trip", "Goes to your sign-in email"],
    ["tripPush", "Push me each new trip", "On devices where you turned notifications on"],
    ["payrollEmail", "Payroll email", "Every payday: who's owed what"],
    ["payrollPush", "Payroll push", "A nudge on payday morning"],
  ];
  return (
    <div className="card flat">
      {rows.map(([k, t, s]) => (
        <label className="toggle" key={k}>
          <div><b>{t}</b><small>{s}</small></div>
          <input type="checkbox" checked={p[k] !== false} onChange={flip(k)} />
          <span className="sw" aria-hidden="true" />
        </label>
      ))}
    </div>
  );
}

export function TestEmail() {
  const { busy, run } = useAction();
  return (
    <button className={"btn sm dark" + (busy ? " busy" : "")} type="button" onClick={() => run("e", () => api("/api/admin/test", { kind: "email" }), "Test email sent. Check your inbox.")}>
      <Icon name="mail" /> Send me a test email
    </button>
  );
}
