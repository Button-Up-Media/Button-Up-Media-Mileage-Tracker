"use client";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { forgotAction, loginAction, resendAction, resetAction, signupAction } from "@/app/(auth)/actions";

function Submit({ children, className = "btn block" }) {
  const { pending } = useFormStatus();
  return <button className={className + (pending ? " busy" : "")} type="submit" disabled={pending}>{children}</button>;
}

export function LoginForm({ notice }) {
  const [s, act] = useActionState(loginAction, null);
  return (
    <form action={act}>
      {s?.error ? <p className="err" role="alert">{s.error}</p> : notice ? <p className="ok">{notice}</p> : null}
      <label className="field"><span>Email</span>
        <input className="input" name="email" type="email" autoComplete="email" inputMode="email" required defaultValue={s?.email || ""} />
      </label>
      <label className="field"><span>Password</span>
        <input className="input" name="password" type="password" autoComplete="current-password" required />
      </label>
      <Submit>Sign in</Submit>
      <p style={{ margin: "14px 0 0", textAlign: "center" }}><Link className="link" href="/forgot">Forgot your password?</Link></p>
    </form>
  );
}

export function SignupForm() {
  const [s, act] = useActionState(signupAction, null);
  return (
    <form action={act}>
      {s?.error && <p className="err" role="alert">{s.error}</p>}
      <label className="field"><span>Your name</span>
        <input className="input" name="name" autoComplete="name" required defaultValue={s?.name || ""} />
      </label>
      <label className="field"><span>Email</span>
        <input className="input" name="email" type="email" autoComplete="email" inputMode="email" required defaultValue={s?.email || ""} />
      </label>
      <label className="field"><span>Password</span>
        <input className="input" name="password" type="password" autoComplete="new-password" minLength={8} required placeholder="8 characters or more" />
      </label>
      <Submit>Create account</Submit>
    </form>
  );
}

export function ForgotForm() {
  const [s, act] = useActionState(forgotAction, null);
  return (
    <form action={act}>
      {s?.error && <p className="err" role="alert">{s.error}</p>}
      {s?.ok && <p className="ok" role="status">{s.ok}</p>}
      <label className="field"><span>Email</span>
        <input className="input" name="email" type="email" autoComplete="email" inputMode="email" required defaultValue={s?.email || ""} />
      </label>
      <Submit>Send reset link</Submit>
    </form>
  );
}

export function ResetForm({ token }) {
  const [s, act] = useActionState(resetAction, null);
  return (
    <form action={act}>
      {s?.error && <p className="err" role="alert">{s.error} {s.expired && <Link href="/forgot">Get a new link</Link>}</p>}
      <input type="hidden" name="token" value={token} />
      <label className="field"><span>New password</span>
        <input className="input" name="password" type="password" autoComplete="new-password" minLength={8} required placeholder="8 characters or more" />
      </label>
      <Submit>Save password</Submit>
    </form>
  );
}

export function ResendForm() {
  const [s, act] = useActionState(resendAction, null);
  return (
    <form action={act}>
      {s?.error && <p className="err" role="alert">{s.error}</p>}
      {s?.ok && <p className="ok" role="status">{s.ok}</p>}
      <Submit className="btn block dark">Send the email again</Submit>
    </form>
  );
}
