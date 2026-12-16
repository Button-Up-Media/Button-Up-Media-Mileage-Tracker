import Link from "next/link";
import { redirect } from "next/navigation";
import { GOOGLE_READY } from "@/auth.config";
import { currentUser } from "@/lib/session";
import AuthShell, { GoogleMark } from "@/components/AuthShell";
import { LoginForm } from "@/components/AuthForms";
import { googleAction } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in · Mileage" };

const ERRORS = {
  AccessDenied: "That account can't get into Mileage. If it was switched off, ask Juan.",
  Configuration: "Google sign-in isn't fully set up yet. Use your email and password for now.",
  OAuthAccountNotLinked: "Sign in the way you did the first time.",
};

export default async function Login({ searchParams }) {
  const sp = await searchParams;
  if (await currentUser()) redirect("/");
  const error = sp?.error ? ERRORS[sp.error] || "Sign-in didn't work. Try again." : null;
  return (
    <AuthShell>
      <h1>Log the drive. Get the miles.</h1>
      {error && <p className="err" role="alert">{error}</p>}
      {GOOGLE_READY && (
        <>
          <form action={googleAction}>
            <button className="gbtn" type="submit"><GoogleMark />Continue with Google</button>
          </form>
          <div className="or">or with email</div>
        </>
      )}
      <LoginForm notice={sp?.reset ? "Password saved. Sign in with it now." : sp?.verified ? "Email confirmed. Sign in to keep going." : null} />
      <p className="foot">New to Mileage? <Link href="/signup">Create an account</Link></p>
    </AuthShell>
  );
}
