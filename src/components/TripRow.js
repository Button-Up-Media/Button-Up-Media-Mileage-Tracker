import Link from "next/link";
import Cover from "./Cover";
import { miles, money, relDay, routeTitle } from "@/lib/format";

// One trip in a list, like a track: cover, where it went, when and how far, and what it pays.
export default function TripRow({ t, looks = {}, today, href, who = false, i = 0 }) {
  const first = (t.stops || []).find((s) => s.kind === "client");
  return (
    <li className="rise" style={{ "--i": i }}>
      {/* No pre-loading: a long list would otherwise fetch every trip it scrolls past. The page loads on the tap. */}
      <Link className="row" href={href} prefetch={false}>
        {first ? <Cover name={first.clientName} color={looks[first.clientId]?.color} logo={looks[first.clientId]?.logo} /> : <Cover icon="pin" />}
        <div>
          <p className="t">{routeTitle(t.stops)}</p>
          <p className="s">
            {t.source === "estimate" && !t.edited_at && <span className="est">Estimate · </span>}
            {who ? (t.user_name || t.user_email) + " · " : ""}
            {relDay(t.trip_date, today)} · {miles(t.miles)}
            {t.edited_at ? " · edited" : ""}
          </p>
        </div>
        <div className="e">
          {money(t.amount)}
          <small>{t.status === "paid" ? "Paid" : "Owed"}</small>
        </div>
      </Link>
    </li>
  );
}
