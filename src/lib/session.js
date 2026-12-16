// Who is signed in, checked against the database on every request: disabling someone locks them out on their
// next click, not when their session runs out.
import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { fail } from "./http.js";
import { promoteIfListed, setupDone, touch, userById } from "./users.js";

export const currentUser = cache(async () => {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;
  let u = await userById(id);
  if (!u || u.status === "disabled") return null;
  u = await promoteIfListed(u);
  touch(u.id).catch(() => {});
  return u;
});

// For pages. Sends people where they need to be: sign in, check email, wait for approval, finish setup.
export async function requireUser({ admin = false, setup = true } = {}) {
  const u = await currentUser();
  if (!u) redirect("/login");
  if (!u.email_verified) redirect("/verify");
  if (u.status === "pending") redirect("/pending");
  if (setup && !setupDone(u)) redirect("/welcome");
  if (admin && u.role !== "admin") redirect("/");
  return u;
}

// For API routes: returns [user, null] or [null, errorResponse].
export async function apiUser({ admin = false } = {}) {
  const u = await currentUser();
  if (!u) return [null, fail("Sign in first", 401)];
  if (!u.email_verified || u.status !== "active") return [null, fail("Your account isn't active yet", 403)];
  if (admin && u.role !== "admin") return [null, fail("Admins only", 403)];
  return [u, null];
}
