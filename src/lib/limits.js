// Simple brakes on sign-in, sign-up and password emails, kept in Postgres so they hold across servers.
import { sql } from "./db.js";

// true if this key has been used fewer than max times in the last `minutes`. Records the attempt either way.
export async function allow(key, max, minutes) {
  const rows = await sql`select count(*)::int as n from auth_attempts where key = ${key} and created_at > now() - make_interval(mins => ${minutes})`;
  await sql`insert into auth_attempts (key) values (${key})`;
  if (Math.random() < 0.02) await sql`delete from auth_attempts where created_at < now() - interval '2 days'`;
  return rows[0].n < max;
}

export async function clear(key) {
  await sql`delete from auth_attempts where key = ${key}`;
}
