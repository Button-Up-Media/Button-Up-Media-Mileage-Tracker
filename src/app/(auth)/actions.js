"use server";
// Sign in, sign up, forgot and reset password. Each one is rate limited and gives the same answer whether or not
// an email has an account, where that would otherwise leak who's signed up.
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { AuthError } from "next-auth";
import bcrypt from "bcryptjs";
import { signIn, signOut } from "@/auth";
import { allow } from "@/lib/limits";
import { sql } from "@/lib/db";
import { baseUrl } from "@/lib/base";
import { announcePending, sendReset, sendVerification, useToken } from "@/lib/tokens";
import { cleanEmail, createUser, markVerified, userByEmail, userById } from "@/lib/users";
import { currentUser } from "@/lib/session";

const ip = async () => ((await headers()).get("x-forwarded-for") || "local").split(",")[0].trim();
const okEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 200;
const LOGIN_ERR = { bad: "Wrong email or password.", slow: "Too many tries. Wait 15 minutes and try again.", off: "This account is switched off. Ask Juan." };

export async function loginAction(_prev, form) {
  const email = cleanEmail(form.get("email"));
  const password = String(form.get("password") || "");
  if (!email || !password) return { error: "Enter your email and password.", email };
  try {
    await signIn("password", { email, password, redirectTo: "/" });
  } catch (e) {
    if (e instanceof AuthError) return { error: LOGIN_ERR[e.code] || LOGIN_ERR.bad, email };
    throw e;
  }
}

export async function googleAction() {
  await signIn("google", { redirectTo: "/" });
}

export async function signOutAction() {
  await signOut({ redirectTo: "/login" });
}

export async function signupAction(_prev, form) {
  const name = String(form.get("name") || "").replace(/\s+/g, " ").trim().slice(0, 80);
  const email = cleanEmail(form.get("email"));
  const password = String(form.get("password") || "");
  const keep = { name, email };
  if (!name) return { error: "Add your name.", ...keep };
  if (!okEmail(email)) return { error: "That email doesn't look right.", ...keep };
  if (password.length < 8) return { error: "Use at least 8 characters for your password.", ...keep };
  if (password.length > 200) return { error: "That password is too long.", ...keep };
  if (!(await allow("signup:" + (await ip()), 8, 60))) return { error: "Too many sign-ups from here. Try again in an hour.", ...keep };
  if (await userByEmail(email)) {
    return { error: "There's already an account for that email. Sign in (with Google if you used it before), or reset your password.", ...keep };
  }
  const hash = await bcrypt.hash(password, 11);
  const user = await createUser({ email, name, passwordHash: hash, verified: false });
  if (!user) return { error: "There's already an account for that email.", ...keep };
  await sendVerification(user, await baseUrl()).catch((e) => console.error("verify mail:", e));
  try {
    await signIn("password", { email, password, redirectTo: "/verify" });
  } catch (e) {
    if (e instanceof AuthError) redirect("/login");
    throw e;
  }
}

export async function resendAction() {
  const u = await currentUser();
  if (!u || u.email_verified) redirect("/");
  if (!(await allow("verify:" + u.id, 3, 30))) return { error: "We just sent one. Check your spam folder, or wait a few minutes." };
  const r = await sendVerification(u, await baseUrl());
  return r.sent ? { ok: "Sent. Check your inbox (and spam)." } : { error: "Email isn't set up yet, so an admin has to approve you instead. Ask Juan." };
}

export async function forgotAction(_prev, form) {
  const email = cleanEmail(form.get("email"));
  if (!okEmail(email)) return { error: "That email doesn't look right.", email };
  if ((await allow("forgot:" + email, 3, 60)) && (await allow("forgot-ip:" + (await ip()), 10, 60))) {
    const u = await userByEmail(email);
    if (u && u.status !== "disabled") await sendReset(u, await baseUrl()).catch((e) => console.error("reset mail:", e));
  }
  return { ok: "If there's an account for that email, a reset link is on its way. It works for one hour.", email };
}

export async function resetAction(_prev, form) {
  const token = String(form.get("token") || "");
  const password = String(form.get("password") || "");
  if (password.length < 8) return { error: "Use at least 8 characters." };
  if (password.length > 200) return { error: "That password is too long." };
  const userId = await useToken(token, "reset");
  if (!userId) return { error: "That link has expired or was already used. Ask for a new one.", expired: true };
  const u = await userById(userId);
  if (!u) return { error: "That account is gone." };
  await sql`update users set password_hash = ${await bcrypt.hash(password, 11)} where id = ${u.id}`;
  const wasPending = !u.email_verified;
  await markVerified(u.id, u.email); // they opened the email, so it's theirs
  if (wasPending) {
    const after = await userById(u.id);
    if (after.status === "pending") await announcePending(after, await baseUrl()).catch(() => {});
  }
  redirect("/login?reset=1");
}
