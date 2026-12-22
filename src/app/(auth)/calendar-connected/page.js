import Link from "next/link";
import AuthShell from "@/components/AuthShell";

export const dynamic = "force-dynamic";
export const metadata = { title: "Google Calendar · Mileage" };

const WHY = {
  setup: "Calendar connections aren't set up on the server yet (the Google client id and secret). Tell Juan.",
  expired: "That took too long. Start again from the app.",
  denied: "Google didn't give access. You can try again any time from the Me tab.",
  box: "Google needs the calendar box ticked on its screen. Try again from the Me tab.",
  failed: "Something went wrong on the way back from Google. Try again from the Me tab.",
};
const BACK = { home: "/", me: "/me", welcome: "/welcome" };

export default async function Connected({ searchParams }) {
  const sp = await searchParams;
  const back = BACK[sp?.back] || "/me";
  const ok = Boolean(sp?.ok);
  const why = sp?.error ? WHY[sp.error] || WHY.failed : "";
  return (
    <AuthShell>
      {ok && (
        <div className="check"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></div>
      )}
      <h1 className="md">{ok ? "Calendar connected." : "Calendar not connected."}</h1>
      <p className="sub" style={{ margin: "-8px 0 22px" }}>
        {ok ? "Shoots on your calendar will show up in Mileage, and you'll get a reminder to log the drive after each one." : why}
      </p>
      <Link className="btn block" href={back}>Back to Mileage</Link>
      <p className="foot small">If this opened in a separate browser window, close it and go back to the Mileage app.</p>
    </AuthShell>
  );
}
