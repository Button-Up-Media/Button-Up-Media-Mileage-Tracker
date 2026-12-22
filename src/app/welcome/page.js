import { redirect } from "next/navigation";
import { requireUser } from "@/lib/session";
import { calendarReady, connection } from "@/lib/calendar";
import Wizard from "@/components/Wizard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Welcome · Mileage" };

// First sign-in: home base, calendar, Home Screen, notifications. Picks up where someone left off.
export default async function Welcome() {
  const u = await requireUser({ setup: false });
  if (u.setup?.done) redirect("/");
  const cal = await connection(u.id);
  const s = u.setup || {};
  const hasHome = u.home_lat != null;
  const ready = calendarReady();
  const start = !hasHome ? "hello" : !s.calendar && !cal && ready ? "calendar" : !s.install ? "install" : !s.notify ? "notify" : "done";
  return (
    <Wizard
      name={u.name}
      start={start}
      home={{ label: u.home_label, address: u.home_address }}
      calendar={cal ? { email: cal.google_email } : null}
      calendarReady={ready}
    />
  );
}
