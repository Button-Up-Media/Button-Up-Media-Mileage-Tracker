// App-wide settings an admin can change: the rate per mile, the payroll reminder schedule, who needs approval.
import { sql } from "./db.js";

export const DEFAULTS = {
  rate: { rate: 0.5 },
  // Every other Thursday, starting Thursday Dec 24, 2026, at 9 AM Eastern.
  payroll: { anchor: "2026-12-24", everyDays: 14, hour: 9 },
  // outside: Google or email accounts outside buttonupmedia.com wait for an admin. all: everyone waits. none: nobody waits.
  signup: { approval: "outside" },
};

export async function getSetting(key) {
  const rows = await sql`select value from settings where key = ${key}`;
  return { ...DEFAULTS[key], ...(rows[0]?.value || {}) };
}

export async function getSettings() {
  const rows = await sql`select key, value from settings`;
  const out = {};
  for (const k of Object.keys(DEFAULTS)) out[k] = { ...DEFAULTS[k], ...(rows.find((r) => r.key === k)?.value || {}) };
  return out;
}

export async function setSetting(key, value, by) {
  await sql`insert into settings (key, value, updated_by, updated_at) values (${key}, ${JSON.stringify(value)}::jsonb, ${by}, now())
    on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now()`;
}

export async function currentRate() {
  return Number((await getSetting("rate")).rate) || DEFAULTS.rate.rate;
}
