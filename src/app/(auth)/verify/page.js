import Link from "next/link";
import { redirect } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import { ResendForm } from "@/components/AuthForms";
import { currentUser } from "@/lib/session";
import { announcePending, useToken } from "@/lib/tokens";
import { markVerified, userById } from "@/lib/users";
import { baseUrl } from "@/lib/base";
import { signOutAction } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Confirm your email · Mileage" };

export default async function Verify({ searchParams }) {
  const token = String((await searchParams)?.token || "");
  let expired = false;
  if (token) {
    const uid = await useToken(token, "verify");
    if (uid) {
      const u = await userById(uid);
      if (u) {
        await markVerified(u.id, u.email);
        const after = await userById(uid);
        if (after.status === "pending") await announcePending(after, await baseUrl()).catch(() => {});
      }
      const me = await currentUser();
      redirect(me ? "/" : "/login?verified=1");
    }
    expired = true;
  }
  const u = await currentUser();
  if (!u) {
    return (
      <AuthShell>
        <h1 className="md">That link has expired.</h1>
        <p className="sub" style={{ marginBottom: 20 }}>Sign in and we'll send a fresh one.</p>
        <Link className="btn block" href="/login">Sign in</Link>
      </AuthShell>
    );
  }
  if (u.email_verified) redirect("/");
  return (
    <AuthShell>
      <h1 className="md">{expired ? "That link has expired." : "Check your email."}</h1>
      <p className="sub" style={{ margin: "-8px 0 22px" }}>
        We sent a link to <b style={{ color: "var(--ink)" }}>{u.email}</b>. Tap it to finish making your account.
      </p>
      <ResendForm />
      <form action={signOutAction} style={{ marginTop: 10 }}>
        <button className="btn block ghost" type="submit">Wrong email? Sign out</button>
      </form>
    </AuthShell>
  );
}
