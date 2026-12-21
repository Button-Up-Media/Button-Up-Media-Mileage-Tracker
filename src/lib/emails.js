// The emails Mileage sends. Plain tables and inline styles so they look right in Gmail on a phone.
import { dayLabel, miles, money, rateText, routeTitle } from "./format.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const Y = "#ffe14d", INK = "#0c0c0d";

function shell(title, inner, cta) {
  return `<!doctype html><html><body style="margin:0;background:#f4f4f0;font-family:Arial,Helvetica,sans-serif;color:${INK}">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f0;padding:24px 12px"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:20px;overflow:hidden">
<tr><td style="background:${INK};padding:18px 24px;color:#fff;font-weight:900;font-size:18px;letter-spacing:.02em">
<span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${Y};margin-right:8px"></span>MILEAGE <span style="color:#a9a9b0;font-weight:600;font-size:13px">&nbsp;Button Up Media</span></td></tr>
<tr><td style="padding:26px 24px 8px"><h1 style="margin:0 0 14px;font-size:28px;line-height:1.1;font-weight:900">${esc(title)}</h1>${inner}</td></tr>
${cta ? `<tr><td style="padding:8px 24px 28px"><a href="${esc(cta.href)}" style="display:inline-block;background:${Y};color:${INK};font-weight:800;text-decoration:none;padding:14px 22px;border-radius:14px">${esc(cta.label)}</a></td></tr>` : ""}
</table><p style="color:#8a8a90;font-size:12px;margin:14px 0 0">Mileage, Button Up Media's mileage tracker.</p></td></tr></table></body></html>`;
}

const big = (a, b) => `<table cellpadding="0" cellspacing="0" style="background:${Y};border-radius:16px;width:100%;margin:0 0 18px"><tr>
<td style="padding:16px 18px;font-size:34px;font-weight:900">${esc(a)}</td><td align="right" style="padding:16px 18px;font-size:20px;font-weight:800">${esc(b)}</td></tr></table>`;

export function tripEmail({ trip, user, url }) {
  const stops = [trip.start_point, ...trip.stops, ...(trip.round_trip ? [{ ...trip.start_point, back: true }] : [])];
  const rows = stops.map((s, i) => {
    const name = s.back ? `Back to ${s.label || "start"}` : s.kind === "client" ? `${s.clientName}${s.label ? " · " + s.label : ""}` : s.label || "Start";
    const legMiles = i === 0 ? "" : s.back ? miles(trip.return_miles) : miles(s.miles);
    const why = s.purpose ? `<br><span style="color:#6c6c75">${esc(s.purpose)}</span>` : "";
    return `<tr><td style="padding:8px 0;border-top:1px solid #eee"><b>${esc(name)}</b><br><span style="color:#6c6c75;font-size:13px">${esc(s.address || "")}</span>${why}</td>
<td align="right" style="padding:8px 0;border-top:1px solid #eee;white-space:nowrap;color:#6c6c75">${esc(legMiles)}</td></tr>`;
  }).join("");
  const est = trip.source === "estimate"
    ? `<p style="margin:0 0 14px;padding:10px 14px;background:#fff3d1;border-left:4px solid #ffb938;border-radius:8px;font-size:14px"><b>Estimate:</b> maps were down, so the miles are a straight-line guess. Check them before payday.</p>`
    : "";
  const inner = `<p style="margin:0 0 14px;font-size:16px">${esc(user.name || user.email)} logged a trip on <b>${esc(dayLabel(trip.trip_date))}</b>.</p>
${est}
${big(miles(trip.miles), money(trip.amount))}
<table width="100%" cellpadding="0" cellspacing="0" style="font-size:15px">${rows}</table>
<p style="color:#6c6c75;font-size:13px;margin:14px 0 0">${esc(rateText(trip.rate))}${trip.note ? " · Note: " + esc(trip.note) : ""}</p>`;
  return {
    subject: `${user.name || user.email}: ${miles(trip.miles)}${trip.source === "estimate" ? " (estimate)" : ""} · ${money(trip.amount)} · ${routeTitle(trip.stops)}`,
    html: shell("New trip logged", inner, { href: url, label: "Review trip" }),
    text: `${user.name || user.email} logged ${miles(trip.miles)} (${money(trip.amount)}) on ${dayLabel(trip.trip_date)}: ${routeTitle(trip.stops)}. Review: ${url}`,
  };
}

export function payrollEmail({ runDate, people, url }) {
  const total = people.reduce((a, p) => a + Number(p.amount), 0);
  const totalMiles = people.reduce((a, p) => a + Number(p.miles), 0);
  const rows = people.map((p) => `<tr><td style="padding:10px 0;border-top:1px solid #eee"><b>${esc(p.name || p.email)}</b><br>
<span style="color:#6c6c75;font-size:13px">${p.trips} trip${p.trips === 1 ? "" : "s"} · ${esc(miles(p.miles))}</span></td>
<td align="right" style="padding:10px 0;border-top:1px solid #eee;font-weight:800;font-size:17px">${esc(money(p.amount))}</td></tr>`).join("");
  const inner = people.length
    ? `<p style="margin:0 0 14px;font-size:16px">Payday is <b>${esc(dayLabel(runDate))}</b>. Add these miles to this round of paychecks, then mark them paid in Mileage.</p>
${big(money(total), miles(totalMiles))}<table width="100%" cellpadding="0" cellspacing="0" style="font-size:15px">${rows}</table>`
    : `<p style="margin:0 0 14px;font-size:16px">Payday is <b>${esc(dayLabel(runDate))}</b>. Nobody has unpaid miles this time.</p>`;
  return {
    subject: people.length ? `Mileage for payroll: ${money(total)} for ${people.length} ${people.length === 1 ? "person" : "people"}` : "Mileage for payroll: nothing owed",
    html: shell("Mileage for this payroll", inner, { href: url, label: "Open payroll" }),
    text: people.length
      ? `Mileage for payroll ${dayLabel(runDate)}: ${people.map((p) => `${p.name || p.email} ${money(p.amount)} (${miles(p.miles)})`).join("; ")}. Total ${money(total)}. ${url}`
      : `Mileage for payroll ${dayLabel(runDate)}: nothing owed. ${url}`,
  };
}

export function verifyEmail({ name, url }) {
  return {
    subject: "Confirm your email for Mileage",
    html: shell(`Hi ${name || "there"}, confirm your email`, `<p style="margin:0 0 8px;font-size:16px">Tap the button to finish making your Mileage account. The link works for 48 hours.</p>`, { href: url, label: "Confirm email" }),
    text: `Confirm your email for Mileage: ${url}`,
  };
}

export function resetEmail({ url }) {
  return {
    subject: "Reset your Mileage password",
    html: shell("Reset your password", `<p style="margin:0 0 8px;font-size:16px">Tap the button to pick a new password. The link works for one hour. If you didn't ask for this, ignore this email.</p>`, { href: url, label: "Pick a new password" }),
    text: `Reset your Mileage password: ${url}`,
  };
}

export function signupEmail({ user, url }) {
  return {
    subject: `${user.name || user.email} wants into Mileage`,
    html: shell("Someone is waiting for approval", `<p style="margin:0 0 8px;font-size:16px"><b>${esc(user.name)}</b> (${esc(user.email)}) made a Mileage account. They can log trips once an admin approves them.</p>`, { href: url, label: "Review on the Team page" }),
    text: `${user.name} (${user.email}) is waiting for approval in Mileage: ${url}`,
  };
}
