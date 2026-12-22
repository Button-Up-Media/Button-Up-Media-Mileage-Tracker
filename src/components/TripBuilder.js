"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, toast, uuid } from "@/client/api";
import { addDays, dayLabel, money, rateText } from "@/lib/format";
import Icon from "./Icon";
import Cover from "./Cover";
import Sheet from "./Sheet";
import Portal from "./Portal";
import AddressSearch from "./AddressSearch";
import Counter from "./Counter";
import { Car } from "./Mark";

const weekday = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
const mi = (n) => (Number(n) || 0).toFixed(1);

// The trip form: when, where from, each stop in order, and whether you drove back. Miles update as you go.
export default function TripBuilder({ clients, home, rate, today, recent, prefill }) {
  const router = useRouter();
  const locById = useMemo(() => {
    const m = new Map();
    for (const c of clients) for (const l of c.locations) m.set(l.id, { ...l, client: c });
    return m;
  }, [clients]);
  const fresh = () => ({
    date: prefill?.date || today,
    start: prefill?.start || { kind: "home" },
    stops: (prefill?.stops || []).filter((s) => s.kind !== "client" || locById.has(s.locationId)).map((s) => ({ ...s, key: uuid() })),
    roundTrip: prefill?.roundTrip ?? true,
    note: "",
    eventId: prefill?.eventId || null,
  });
  const [trip, setTrip] = useState(fresh);
  const [sheet, setSheet] = useState(prefill?.pickClient ? { mode: "add", view: "locations", clientId: prefill.pickClient } : null);
  const [preview, setPreview] = useState(null);
  const [calc, setCalc] = useState(false);
  const [calcErr, setCalcErr] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(null);

  const homeReady = home.lat != null && home.lng != null;

  function describe(p) {
    if (!p || p.kind === "home") return { title: home.label || "Home", sub: home.address || "Set your home base on the Me tab", cover: { icon: "home" } };
    if (p.kind === "client") {
      const l = locById.get(p.locationId);
      if (!l) return { title: "Location removed", sub: "Pick it again", cover: { icon: "pin" } };
      return { title: l.client.name, sub: [l.label, l.address].filter(Boolean).join(" · "), cover: { name: l.client.name, color: l.client.color, logo: l.client.logo } };
    }
    return { title: p.label || p.place?.name || "Custom place", sub: p.place?.address || "", cover: { icon: "pin" } };
  }

  const payload = (t) => ({
    date: t.date,
    start: t.start.kind === "client" ? { kind: "client", locationId: t.start.locationId }
      : t.start.kind === "custom" ? { kind: "custom", place: t.start.place, label: t.start.label } : { kind: "home" },
    stops: t.stops.map((s) => (s.kind === "client"
      ? { kind: "client", locationId: s.locationId, purpose: s.purpose || "" }
      : { kind: "custom", place: s.place, label: s.label, purpose: s.purpose || "" })),
    roundTrip: t.roundTrip,
    note: t.note,
    eventId: t.eventId,
  });

  // Work out the miles whenever the places change (not when someone types a note).
  const routeKey = JSON.stringify([trip.start.kind, trip.start.locationId, trip.start.place?.sig, trip.stops.map((s) => s.locationId || s.place?.sig), trip.roundTrip]);
  useEffect(() => {
    if (!trip.stops.length || (trip.start.kind === "home" && !homeReady)) {
      setPreview(null);
      setCalc(false);
      return;
    }
    let live = true;
    setCalc(true);
    setCalcErr("");
    const t = setTimeout(async () => {
      try {
        const r = await api("/api/route", payload(trip));
        if (live) setPreview(r);
      } catch (e) {
        if (live) { setPreview(null); setCalcErr(e.message); }
      } finally {
        if (live) setCalc(false);
      }
    }, 220);
    return () => { live = false; clearTimeout(t); };
  }, [routeKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch) => setTrip((t) => ({ ...t, ...patch }));
  function commit(point) {
    const s = sheet;
    setSheet(null);
    if (s.mode === "start") return set({ start: point });
    if (s.mode === "edit") return setTrip((t) => ({ ...t, stops: t.stops.map((x) => (x.key === s.key ? { ...point, key: x.key } : x)) }));
    setTrip((t) => ({ ...t, stops: [...t.stops, { ...point, key: uuid() }] }));
  }
  const removeStop = (key) => { setSheet(null); setTrip((t) => ({ ...t, stops: t.stops.filter((x) => x.key !== key) })); };
  const moveUp = (i) => setTrip((t) => {
    const s = t.stops.slice();
    [s[i - 1], s[i]] = [s[i], s[i - 1]];
    return { ...t, stops: s };
  });

  const missingPurpose = trip.stops.some((s) => s.kind === "custom" && !String(s.purpose || "").trim());
  const ready = trip.stops.length > 0 && !calc && preview && preview.total > 0 && !missingPurpose && !saving;

  async function submit() {
    setSaving(true);
    try {
      const { trip: t } = await api("/api/trips", payload(trip));
      navigator.vibrate?.(14);
      setDone(t);
    } catch (e) {
      toast(e.message, { bad: true });
    } finally {
      setSaving(false);
    }
  }
  function again() {
    setDone(null);
    setTrip({ date: today, start: { kind: "home" }, stops: [], roundTrip: true, note: "", eventId: null });
    window.scrollTo({ top: 0 });
  }

  const days = Array.from({ length: 7 }, (_, i) => addDays(today, -i));
  const startD = describe(trip.start);
  const legs = preview?.legs || [];

  const total = (
    <div className="tot">
      <b>{preview ? <Counter value={preview.total} format={(n) => n.toFixed(1) + " mi"} /> : "0.0 mi"}</b>
      <span>{calc ? "Working out the miles…" : preview ? <>{money(preview.amount)} at {rateText(preview.rate)}</> : rateText(rate)}</span>
    </div>
  );
  const submitBtn = (
    <button className={"btn" + (saving ? " busy" : "")} type="button" disabled={!ready} onClick={submit}>
      {missingPurpose ? "Say what for" : "Submit trip"}
    </button>
  );

  return (
    <div className="page">
      <div className="lhead">
        <Link className="icon-btn" href="/" aria-label="Close"><Icon name="x" /></Link>
        <h1>{prefill?.repeat ? "Same route" : "Log a trip"}</h1>
      </div>
      {prefill?.eventTitle && (
        <p style={{ margin: "-6px 0 16px" }}><span className="chip y"><Icon name="calendar" size={14} stroke={2.4} /> {prefill.eventTitle}</span></p>
      )}

      <div className="split main-first">
      <div className="split-a">
      <p className="lbl" style={{ margin: "0 0 8px" }}>When</p>
      <div className="datebar" role="group" aria-label="Day of the trip">
        {days.map((d, i) => (
          <button key={d} type="button" aria-pressed={trip.date === d} onClick={() => set({ date: d })}>
            <small>{i === 0 ? "Today" : weekday(d)}</small><b>{Number(d.slice(8))}</b>
          </button>
        ))}
        {!days.includes(trip.date) && (
          <button type="button" aria-pressed="true"><small>{weekday(trip.date)}</small><b>{Number(trip.date.slice(8))}</b></button>
        )}
        <label title="Pick another day">
          <Icon name="calendar" />
          <small>Other</small>
          <input type="date" max={today} value={trip.date} onChange={(e) => e.target.value && set({ date: e.target.value })} aria-label="Pick another day" />
        </label>
      </div>

      <p className="lbl" style={{ margin: "4px 0 8px" }}>Route</p>
      <ol className="route">
        <li className="stop start">
          <span className="dot"><Icon name="flag" stroke={2.4} /></span>
          <button className="stop-body" type="button" onClick={() => setSheet({ mode: "start", view: "pick" })} aria-label={"Starting point: " + startD.title + ". Change"}>
            <div className="body"><b>{startD.title}</b><small>{startD.sub}</small></div>
          </button>
          <span className="leg small" style={{ fontSize: 13, fontFamily: "var(--f)", fontWeight: 700 }}>Change</span>
        </li>
        {trip.stops.map((s, i) => {
          const d = describe(s);
          return (
            <li key={s.key} className={"stop " + (s.kind === "client" ? "client" : "custom")}>
              <span className={"dot" + (s.kind === "client" ? " c-" + (d.cover.color || "sun") : "")}>{s.kind === "client" ? i + 1 : <Icon name="pin" />}</span>
              <button className="stop-body" type="button" onClick={() => setSheet({ mode: "edit", view: "edit", key: s.key, index: i })} aria-label={`Stop ${i + 1}: ${d.title}. Edit`}>
                <div className="body">
                  <b>{d.title}</b>
                  <small>{d.sub}</small>
                  {s.kind === "custom" && <small className="why">{s.purpose || <span style={{ color: "var(--tomato)" }}>Tap to say what it was for</span>}</small>}
                </div>
              </button>
              <span className={"leg" + (legs[i] != null && !calc ? " on" : "")}>{legs[i] != null ? mi(legs[i]) : "…"}</span>
            </li>
          );
        })}
        {trip.roundTrip && trip.stops.length > 0 && (
          <li className="stop back">
            <span className="dot"><Icon name="loop" /></span>
            <div className="body"><b>Back to {startD.title}</b><small>{startD.sub}</small></div>
            <span className={"leg" + (preview && !calc ? " on" : "")}>{preview ? mi(preview.returnMiles) : "…"}</span>
          </li>
        )}
      </ol>
      <button className="addstop" type="button" onClick={() => setSheet({ mode: "add", view: "pick" })}>
        <span className="dot"><Icon name="plus" stroke={2.6} /></span>
        <span>{trip.stops.length ? "Add another stop" : "Where did you go?"}</span>
      </button>
      </div>

      <div className="split-b">
      {/* Wide screens: the total and the submit button sit here instead of in the bottom bar. */}
      <div className="sumcard">
        <p className="lbl">Trip total</p>
        {total}
        {submitBtn}
      </div>

      <div className="card flat" style={{ marginTop: 14 }}>
        <label className="toggle">
          <div><b>Round trip</b><small>Drove back to {startD.title} after the last stop</small></div>
          <input type="checkbox" checked={trip.roundTrip} onChange={(e) => set({ roundTrip: e.target.checked })} />
          <span className="sw" aria-hidden="true" />
        </label>
      </div>

      <details className="more">
        <summary>Add a note</summary>
        <div>
          <textarea className="input" maxLength={500} placeholder="Anything the admins should know? (tolls, a detour, gear run)" value={trip.note}
            onChange={(e) => set({ note: e.target.value })} />
        </div>
      </details>

      {!homeReady && trip.start.kind === "home" && (
        <p className="err">Set your home base first. <Link href="/me#home">Set it on the Me tab</Link></p>
      )}
      {calcErr && <p className="err">{calcErr}</p>}
      {preview?.source === "estimate" && !calc && (
        <div className="warn" role="status">
          <b>Maps are down, so these miles are an estimate.</b>
          <span>They're measured in a straight line and may not be right. You can still submit: the trip gets an Estimate tag. Let an admin know so they can check the miles.</span>
        </div>
      )}
      </div>
      </div>

      <div className="sumpad" aria-hidden="true" />
      <Portal>
        <div className="sumbar">
          <div className="in">
            {total}
            {submitBtn}
          </div>
        </div>
      </Portal>

      {sheet && (
        <PlaceSheet sheet={sheet} setSheet={setSheet} clients={clients} home={home} recent={recent} homeReady={homeReady}
          trip={trip} onPick={commit} onRemove={removeStop} onMoveUp={moveUp} onPurpose={(key, purpose) => {
            setTrip((t) => ({ ...t, stops: t.stops.map((x) => (x.key === key ? { ...x, purpose } : x)) }));
          }} describe={describe} />
      )}

      {done && (
        <Portal>
        <div className="done" role="dialog" aria-modal="true" aria-label="Trip logged">
          <div className="road"><div className="car"><Car /></div></div>
          <p className="eyebrow">Trip logged · {dayLabel(done.trip_date)}</p>
          <div className="big"><Counter value={done.miles} format={(n) => n.toFixed(1)} ms={800} /><small> mi</small></div>
          <div className="amt">{money(done.amount)}</div>
          <p>{done.source === "estimate"
            ? "Maps were down, so these miles are an estimate. Let an admin know so they can check them."
            : "It's in for your next check. Nothing else to do."}</p>
          <div className="btns">
            <button className="btn" type="button" onClick={() => { router.push("/"); router.refresh(); }}>Done</button>
            <button className="btn ghost" type="button" onClick={again}>Log another</button>
          </div>
        </div>
        </Portal>
      )}
    </div>
  );
}

// The bottom sheet for picking a place: a client (then which location), or any other address.
function PlaceSheet({ sheet, setSheet, clients, home, recent, homeReady, trip, onPick, onRemove, onMoveUp, onPurpose, describe }) {
  const [tab, setTab] = useState(sheet.tab || "clients");
  const [q, setQ] = useState("");
  const [draft, setDraft] = useState({ place: null, purpose: "", label: "" });
  const isStart = sheet.mode === "start";
  const close = () => setSheet(null);
  const go = (patch) => setSheet({ ...sheet, ...patch });

  const shown = q.trim() ? clients.filter((c) => c.name.toLowerCase().includes(q.trim().toLowerCase())) : clients;
  const pickClient = (c) => {
    if (c.locations.length === 1) return onPick({ kind: "client", clientId: c.id, locationId: c.locations[0].id, purpose: "" });
    go({ view: "locations", clientId: c.id });
  };

  if (sheet.view === "locations") {
    const c = clients.find((x) => x.id === sheet.clientId);
    return (
      <Sheet title={c?.name || "Locations"} onClose={close} back={() => go({ view: "pick" })}>
        <p className="mute small" style={{ margin: "0 0 8px" }}>Which location?</p>
        <ul className="list">
          {(c?.locations || []).map((l, i) => (
            <li key={l.id} className="rise" style={{ "--i": i }}>
              <button className="row" type="button" onClick={() => onPick({ kind: "client", clientId: c.id, locationId: l.id, purpose: "" })}>
                <Cover name={c.name} color={c.color} logo={c.logo} />
                <div><p className="t">{l.label || l.address.split(",")[0]}</p><p className="s">{l.address}</p></div>
                <Icon name="right" size={20} />
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    );
  }

  if (sheet.view === "edit") {
    const s = trip.stops.find((x) => x.key === sheet.key);
    if (!s) return null;
    const d = describe(s);
    const c = s.kind === "client" ? clients.find((x) => x.id === s.clientId) : null;
    return (
      <Sheet title={`Stop ${sheet.index + 1}`} onClose={close}>
        <div className="row" style={{ margin: "0 0 12px" }}>
          {d.cover.icon ? <Cover icon={d.cover.icon} /> : <Cover name={d.cover.name} color={d.cover.color} logo={d.cover.logo} />}
          <div><p className="t">{d.title}</p><p className="s">{d.sub}</p></div>
          <span />
        </div>
        {s.kind === "custom" && (
          <label className="field"><span>What was it for?</span>
            <input className="input" autoFocus value={s.purpose || ""} maxLength={200} placeholder="Like: picked up gear at B&H"
              onChange={(e) => onPurpose(s.key, e.target.value)} />
          </label>
        )}
        <div className="btns">
          <button className="btn sm" type="button" onClick={close}>Done</button>
          {c && c.locations.length > 1 && (
            <button className="btn sm dark" type="button" onClick={() => go({ mode: "edit", view: "locations", clientId: c.id })}>Other location</button>
          )}
          {sheet.index > 0 && (
            <button className="btn sm dark" type="button" onClick={() => { onMoveUp(sheet.index); close(); }}><Icon name="up" /> Move up</button>
          )}
          <button className="btn sm danger" type="button" onClick={() => onRemove(s.key)}><Icon name="trash" /> Remove</button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet title={isStart ? "Starting from" : "Where to?"} onClose={close}>
      {isStart && (
        <ul className="list" style={{ marginBottom: 12 }}>
          <li>
            <button className="row" type="button" onClick={() => onPick({ kind: "home" })} disabled={!homeReady}>
              <Cover icon="home" />
              <div><p className="t">{home.label || "Home"}</p><p className="s">{home.address || "Not set yet"}</p></div>
              {trip.start.kind === "home" ? <span className="chip y">Now</span> : <Icon name="right" size={20} />}
            </button>
          </li>
        </ul>
      )}
      <div className="seg" role="tablist" style={{ marginBottom: 14 }}>
        <button type="button" role="tab" aria-pressed={tab === "clients"} onClick={() => setTab("clients")}>Clients</button>
        <button type="button" role="tab" aria-pressed={tab === "place"} onClick={() => setTab("place")}>Other place</button>
      </div>

      {tab === "clients" ? (
        <>
          {clients.length > 6 && (
            <div className="search">
              <Icon name="search" />
              <input className="input" type="search" placeholder="Search clients" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search clients" />
            </div>
          )}
          {shown.length ? (
            <div className="grid">
              {shown.map((c, i) => (
                <button key={c.id} className="gcard rise" style={{ "--i": i }} type="button" onClick={() => pickClient(c)}>
                  <Cover lg name={c.name} color={c.color} logo={c.logo} />
                  <b>{c.name}</b>
                  <small>{c.locations.length} location{c.locations.length === 1 ? "" : "s"}</small>
                </button>
              ))}
            </div>
          ) : (
            <p className="empty">{clients.length ? "No client by that name." : "No clients yet. An admin adds them. Use Other place for now."}</p>
          )}
        </>
      ) : (
        <>
          {!draft.place && recent.length > 0 && (
            <>
              <p className="lbl" style={{ margin: "0 0 6px" }}>Recent places</p>
              <ul className="list" style={{ marginBottom: 14 }}>
                {recent.map((r, i) => (
                  <li key={r.place.sig} className="rise" style={{ "--i": i }}>
                    <button className="row" type="button" onClick={() => setDraft({ place: r.place, label: r.label, purpose: isStart ? "" : r.purpose })}>
                      <Cover icon="pin" />
                      <div><p className="t">{r.label}</p><p className="s">{r.place.address}</p></div>
                      <Icon name="right" size={20} />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="field">
            <span>Address</span>
            <AddressSearch value={draft.place} autoFocus={!recent.length} near={home.lat != null ? { lat: home.lat, lng: home.lng } : null}
              onPick={(p) => setDraft((d) => ({ ...d, place: p, label: p ? p.name || p.address.split(",")[0] : "" }))} />
          </div>
          {draft.place && (
            <>
              <label className="field"><span>Name it</span>
                <input className="input" value={draft.label} maxLength={80} onChange={(e) => setDraft({ ...draft, label: e.target.value })} />
              </label>
              {!isStart && (
                <label className="field"><span>What was it for?</span>
                  <input className="input" value={draft.purpose} maxLength={200} placeholder="Like: picked up gear at B&H" autoFocus
                    onChange={(e) => setDraft({ ...draft, purpose: e.target.value })} />
                </label>
              )}
              <button className="btn block" type="button" disabled={!isStart && !draft.purpose.trim()}
                onClick={() => onPick({ kind: "custom", place: draft.place, label: draft.label.trim() || draft.place.address.split(",")[0], purpose: draft.purpose.trim() })}>
                {isStart ? "Start here" : "Add stop"}
              </button>
            </>
          )}
        </>
      )}
    </Sheet>
  );
}
