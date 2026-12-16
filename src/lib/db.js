// Postgres. On Vercel this is Neon over HTTP (fast from serverless). A local Postgres (localhost in DATABASE_URL)
// goes through node-postgres instead, so the app can run fully offline in development.
import { neon } from "@neondatabase/serverless";

let run;

async function runner() {
  if (run) return run;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  if (/@(localhost|127\.0\.0\.1)[:/]/.test(url)) {
    const { default: pg } = await import("pg");
    const pool = new pg.Pool({ connectionString: url, max: 5 });
    run = async (text, params) => (await pool.query(text, params)).rows;
  } else {
    const client = neon(url);
    run = (text, params) => client.query(text, params);
  }
  return run;
}

// Tagged template: sql`select * from trips where id = ${id}`. Values are always sent as parameters, never pasted in.
export async function sql(strings, ...values) {
  let text = strings[0];
  for (let i = 0; i < values.length; i++) text += "$" + (i + 1) + strings[i + 1];
  const params = values.map((v) => (v === undefined ? null : v));
  return (await runner())(text, params);
}

// Plain query with $1, $2... placeholders, for the few places that build the column list in code.
export async function query(text, params = []) {
  return (await runner())(text, params.map((v) => (v === undefined ? null : v)));
}
