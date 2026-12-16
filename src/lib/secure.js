// Small crypto helpers. Everything is keyed off AUTH_SECRET, which only lives in Vercel's settings.
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const secret = () => {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET is not set");
  return s;
};
const key = (purpose) => createHash("sha256").update(secret() + ":" + purpose).digest();

export const newId = () => randomBytes(12).toString("base64url");
export const newToken = () => randomBytes(32).toString("base64url");
export const sha256 = (s) => createHash("sha256").update(String(s)).digest("hex");

export function hmac(purpose, text) {
  return createHmac("sha256", key(purpose)).update(String(text)).digest("base64url");
}

export function sameText(a, b) {
  const x = Buffer.from(String(a || "")), y = Buffer.from(String(b || ""));
  return x.length === y.length && timingSafeEqual(x, y);
}

// A short signed note that comes back to us later (Google's sign-in "state"). Expires after ttl seconds.
export function seal(purpose, data, ttl = 900) {
  const body = Buffer.from(JSON.stringify({ ...data, exp: Math.floor(Date.now() / 1000) + ttl })).toString("base64url");
  return body + "." + hmac(purpose, body);
}

export function unseal(purpose, token) {
  const [body, sig] = String(token || "").split(".");
  if (!body || !sig || !sameText(sig, hmac(purpose, body))) return null;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    return data.exp > Date.now() / 1000 ? data : null;
  } catch {
    return null;
  }
}

// Encrypt secrets we keep in the database (Google Calendar tokens).
export function encrypt(text) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key("db-secret"), iv);
  const enc = Buffer.concat([c.update(String(text), "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64url")).join(".");
}

export function decrypt(blob) {
  if (!blob) return null;
  try {
    const [iv, tag, enc] = String(blob).split(".").map((s) => Buffer.from(s, "base64url"));
    const d = createDecipheriv("aes-256-gcm", key("db-secret"), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}
