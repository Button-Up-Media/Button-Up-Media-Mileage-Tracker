// Formatting shared by the server and the browser. Plain functions, no imports.
export const TZ = "America/New_York";

export const round1 = (n) => Math.round((Number(n) || 0) * 10) / 10;
export const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

export function money(n) {
  return (Number(n) || 0).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export function miles(n, unit = true) {
  const v = round1(n).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return unit ? v + " mi" : v;
}

export function rateText(r) {
  const v = Number(r) || 0;
  return "$" + (Math.round(v * 1000) % 10 ? v.toFixed(3) : v.toFixed(2)) + "/mi";
}

const toDate = (ymd) => {
  const [y, m, d] = String(ymd).slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12));
};

// "Thu, Dec 24"
export function dayLabel(ymd, opts = {}) {
  if (!ymd) return "";
  return toDate(ymd).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC", ...opts });
}

export function todayIn(tz = TZ, d = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

export function addDays(ymd, n) {
  const d = toDate(ymd);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(a, b) {
  return Math.round((toDate(b) - toDate(a)) / 86400000);
}

// "Today", "Yesterday", "Tomorrow" or "Thu, Dec 24"
export function relDay(ymd, today) {
  const n = daysBetween(today, ymd);
  if (n === 0) return "Today";
  if (n === -1) return "Yesterday";
  if (n === 1) return "Tomorrow";
  return dayLabel(ymd, Math.abs(n) > 300 ? { year: "numeric" } : {});
}

// "1 trip", "3 trips", "1 person", "2 people".
export function count(n, one, many = one + "s") {
  return `${n} ${n === 1 ? one : many}`;
}

export function initials(name) {
  const parts = String(name || "?").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return ((parts[0][0] || "") + (parts.length > 1 ? parts[parts.length - 1][0] : parts[0][1] || "")).toUpperCase();
}

export function firstName(name) {
  return String(name || "").trim().split(/\s+/)[0] || "there";
}

export const COLORS = ["sun", "lime", "pink", "violet", "cobalt", "tomato", "mint", "sky"];
export const safeColor = (c) => (COLORS.includes(c) ? c : "sun");

// Where a client's logo is. Its fingerprint is part of the address, so a phone can keep the picture for good and
// still pick up a new one straight away.
export const logoUrl = (id, v) => (id && v ? `/api/logo/${encodeURIComponent(id)}?v=${encodeURIComponent(v)}` : null);

// The places on a trip, in order, as one line: "Brewing Buddha → Kyu Ramen"
export function routeTitle(stops) {
  const names = (stops || []).map((s) => (s.kind === "client" ? s.clientName : s.label || "Custom stop"));
  const uniq = names.filter((n, i) => n !== names[i - 1]);
  return uniq.join(" → ") || "Trip";
}

export function greeting(hour) {
  return hour < 5 ? "Late one" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}
