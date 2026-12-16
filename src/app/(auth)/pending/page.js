import Link from "next/link";
import { redirect } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import { currentUser } from "@/lib/session";
import { firstName } from "@/lib/format";
import { signOutAction } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Almost in · Mileage" };

export default async function Pending() {
  const u = await currentUser();
  if (!u) redirect("/login");
  if (!u.email_verified) redirect("/verify");
  if (u.status === "active") redirect("/");
  return (
    <AuthShell>
      <h1 className="md">Almost in, {firstName(u.name)}.</h1>
      <p className="sub" style={{ margin: "-8px 0 22px" }}>
        An admin has to OK new accounts that aren't @buttonupmedia.com. We let them know you're here. Once they approve
        you, this page takes you straight in.
      </p>
      <Link className="btn block" href="/pending" prefetch={false}>Check again</Link>
      <form action={signOutAction} style={{ marginTop: 10 }}>
        <button className="btn block ghost" type="submit">Sign out</button>
      </form>
    </AuthShell>
  );
}
