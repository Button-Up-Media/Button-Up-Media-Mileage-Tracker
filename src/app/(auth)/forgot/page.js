import Link from "next/link";
import AuthShell from "@/components/AuthShell";
import { ForgotForm } from "@/components/AuthForms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reset password · Mileage" };

export default function Forgot() {
  return (
    <AuthShell>
      <h1 className="md">Forgot your password?</h1>
      <p className="sub" style={{ margin: "-10px 0 20px" }}>We'll email you a link to pick a new one.</p>
      <ForgotForm />
      <p className="foot"><Link href="/login">Back to sign in</Link></p>
    </AuthShell>
  );
}
