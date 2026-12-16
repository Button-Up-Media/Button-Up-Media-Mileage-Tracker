import Link from "next/link";
import { redirect } from "next/navigation";
import { GOOGLE_READY } from "@/auth.config";
import { currentUser } from "@/lib/session";
import AuthShell, { GoogleMark } from "@/components/AuthShell";
import { SignupForm } from "@/components/AuthForms";
import { googleAction } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Create account · Mileage" };

export default async function Signup() {
  if (await currentUser()) redirect("/");
  return (
    <AuthShell>
      <h1>Make your account.</h1>
      {GOOGLE_READY && (
        <>
          <form action={googleAction}>
            <button className="gbtn" type="submit"><GoogleMark />Sign up with Google</button>
          </form>
          <div className="or">or with email</div>
        </>
      )}
      <SignupForm />
      <p className="foot">Already have one? <Link href="/login">Sign in</Link></p>
    </AuthShell>
  );
}
