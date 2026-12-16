import Link from "next/link";
import AuthShell from "@/components/AuthShell";
import { ResetForm } from "@/components/AuthForms";
import { peekToken } from "@/lib/tokens";

export const dynamic = "force-dynamic";
export const metadata = { title: "New password · Mileage" };

export default async function Reset({ searchParams }) {
  const token = String((await searchParams)?.token || "");
  const ok = await peekToken(token, "reset");
  return (
    <AuthShell>
      <h1 className="md">{ok ? "Pick a new password." : "That link has expired."}</h1>
      {ok ? <ResetForm token={token} /> : <Link className="btn block" href="/forgot">Get a new link</Link>}
      <p className="foot"><Link href="/login">Back to sign in</Link></p>
    </AuthShell>
  );
}
