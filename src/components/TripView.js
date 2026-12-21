import Cover from "./Cover";
import Icon from "./Icon";
import { dayLabel, miles, money, rateText } from "@/lib/format";

// A trip, read-only: the big numbers, then the route stop by stop with the miles for each leg.
export default function TripView({ t, colors = {}, who = false, children = null }) {
  const start = t.start_point || {};
  const startTitle = start.kind === "client" ? start.clientName : start.label || "Start";
  return (
    <div className="split">
      <div className="split-a">
      <div className="slab rise">
        <p className="eyebrow">{dayLabel(t.trip_date, { year: "numeric" })}{who ? " · " + (t.user_name || t.user_email) : ""}</p>
        <span className="big">{miles(t.miles, false)}<small>mi</small></span>
        <div className="row2">
          <div>{money(t.amount)}</div>
          <span>{rateText(t.rate)} · {t.status === "paid" ? "Paid" : "Owed"}</span>
        </div>
      </div>
      {t.source === "estimate" && !t.edited_at && (
        <div className="warn">
          <b>Estimate: maps were down when this was logged.</b>
          <span>{who ? "The miles are a straight-line guess. Check them and adjust below if they're off." : "The miles are a straight-line guess and may not be right. Let an admin know so they can check them."}</span>
        </div>
      )}
      {t.edited_at && Number(t.calc_miles) !== Number(t.miles) && (
        <p className="small mute" style={{ fontWeight: 650 }}>
          Changed from {miles(t.calc_miles)} by {t.edited_by_name || "an admin"}{t.edit_note ? `: "${t.edit_note}"` : ""}
        </p>
      )}
      </div>
      <div className="split-b">
      <h2>Route</h2>
      <ol className="route">
        <li className="stop start">
          <span className="dot"><Icon name="flag" stroke={2.4} /></span>
          <div className="body"><b>{startTitle}</b><small>{start.address}</small></div>
          <span className="leg">Start</span>
        </li>
        {(t.stops || []).map((s, i) => (
          <li key={i} className={"stop " + s.kind} style={{ animationDelay: `${Math.min(i + 1, 8) * 45}ms` }}>
            <span className={"dot" + (s.kind === "client" ? " c-" + (colors[s.clientId] || "sun") : "")}>{s.kind === "client" ? i + 1 : <Icon name="pin" />}</span>
            <div className="body">
              <b>{s.kind === "client" ? s.clientName : s.label}</b>
              <small>{[s.kind === "client" ? s.label : "", s.address].filter(Boolean).join(" · ")}</small>
              {s.purpose && <small className="why">{s.purpose}</small>}
            </div>
            <span className="leg on">{miles(s.miles, false)}</span>
          </li>
        ))}
        {t.round_trip && (
          <li className="stop back">
            <span className="dot"><Icon name="loop" /></span>
            <div className="body"><b>Back to {startTitle}</b><small>{start.address}</small></div>
            <span className="leg on">{miles(t.return_miles, false)}</span>
          </li>
        )}
      </ol>
      {t.note && (
        <div className="card" style={{ marginTop: 14 }}>
          <p className="lbl" style={{ margin: "0 0 4px" }}>Note</p>
          <p style={{ margin: 0, fontWeight: 600 }}>{t.note}</p>
        </div>
      )}
      <p className="small mute" style={{ marginTop: 12, fontWeight: 600 }}>
        Logged {new Date(t.created_at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" })}
        {t.source === "estimate" ? " · miles estimated (maps were down)" : t.source === "osrm" ? " · road miles from OpenStreetMap" : " · road miles from Google Maps"}
      </p>
      {children}
      </div>
    </div>
  );
}

export function TripCover({ t, colors }) {
  const first = (t.stops || []).find((s) => s.kind === "client");
  return first ? <Cover name={first.clientName} color={colors[first.clientId]} /> : <Cover icon="pin" />;
}
