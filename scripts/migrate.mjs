// Creates the tables (safe to run again). Usage: npm run db:migrate
// Vercel also runs it before every build (the vercel-build script), so new tables land with the code that uses them.
import { readFileSync } from "node:fs";

const url = process.env.DATABASE_URL;
if (!url) {
  if (process.argv.includes("--if-configured")) {
    console.log("No DATABASE_URL yet, so no tables were created. Connect a Neon database to the project and redeploy.");
    process.exit(0);
  }
  throw new Error("DATABASE_URL is not set (run vercel env pull .env.local first)");
}
const text = readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8")
  .split("\n").map((l) => l.replace(/--.*$/, "")).join("\n");
const statements = text.split(";").map((s) => s.trim()).filter(Boolean);

if (/@(localhost|127\.0\.0\.1)[:/]/.test(url)) {
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  for (const stmt of statements) await client.query(stmt);
  await client.end();
} else {
  const { neon } = await import("@neondatabase/serverless");
  const sql = neon(url);
  for (const stmt of statements) await sql.query(stmt);
}
console.log("Schema is up to date.");
