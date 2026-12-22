import { requireUser } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { paydays } from "@/lib/payroll";
import { mailReady } from "@/lib/mail";
import { mapsProvider } from "@/lib/geo";
import { calendarReady } from "@/lib/calendar";
import { adminEmails } from "@/lib/users";
import { sql } from "@/lib/db";
import { TZ, dayLabel, rateText, todayIn } from "@/lib/format";
import Icon from "@/components/Icon";
import PushToggle from "@/components/PushToggle";
import { AdminPrefs, PayrollEditor, RateEditor, SignupEditor, TestEmail } from "@/components/AdminActions";

export const metadata = { title: "Settings · Mileage" };

function Check({ ok, title, text }) {
  return (
    <div className="state" style={{ marginBottom: 8 }}>
      <span className={"ic" + (ok ? " on" : "")}><Icon name={ok ? "check" : "x"} stroke={2.6} /></span>
      <div>{title}<small>{text}</small></div>
    </div>
  );
}

export default async function Settings() {
  const u = await requireUser({ admin: true });
  const [s, owed, history] = await Promise.all([
    getSettings(),
    sql`select count(*)::int as n from trips where status = 'submitted'`,
    sql`select r.rate::float8 as rate, r.created_at, r.applied_to_unpaid, u.name from rate_changes r left join users u on u.id = r.changed_by order by r.created_at desc limit 5`,
  ]);
  const next = paydays(s.payroll, todayIn(TZ), 4);
  return (
    <div className="page">
      <div className="head"><h1>Settings</h1></div>

      <div className="panels">
      <section>
      <h2 style={{ marginTop: 8 }}>Rate per mile</h2>
      <RateEditor rate={s.rate.rate} owed={owed[0].n} />
      {history.length > 0 && (
        <p className="small mute" style={{ marginTop: 10, fontWeight: 600 }}>
          {history.map((h) => `${rateText(h.rate)} from ${new Date(h.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: TZ })}${h.name ? " (" + h.name + ")" : ""}`).join(" · ")}
        </p>
      )}

      </section>

      <section>
      <h2>Payroll reminders</h2>
      <p className="small mute" style={{ marginTop: -6 }}>Admins get an email and a push on payday morning with what's owed, so the miles go on that round of paychecks.</p>
      <div className="dates" style={{ margin: "0 0 14px" }}>
        {next.map((d, i) => <span key={d} className={"chip" + (i === 0 ? " y" : "")}>{dayLabel(d)}</span>)}
      </div>
      <PayrollEditor cfg={s.payroll} />

      </section>

      <section>
      <h2>Your notifications</h2>
      <AdminPrefs prefs={u.prefs || {}} />
      <p className="lbl" style={{ margin: "16px 0 8px" }}>Pushes on this device</p>
      <PushToggle why="to get trip and payday pushes here" />

      </section>

      <section>
      <h2>Sign-ups</h2>
      <SignupEditor approval={s.signup.approval} />
      <p className="small mute" style={{ marginTop: -6 }}>Always admins: {adminEmails().join(", ")} (ADMIN_EMAILS in Vercel). Make more admins on the Team tab.</p>

      </section>

      <section>
      <h2>Connections</h2>
      <Check ok={mailReady()} title="Email" text={mailReady() ? "Trip and payroll emails are on." : "Not set up. Add RESEND_API_KEY, or SMTP_HOST/SMTP_USER/SMTP_PASS, in Vercel."} />
      <Check ok={mapsProvider() === "google"} title="Google Maps" text={mapsProvider() === "google" ? "Address search and road miles come from Google." : "Using OpenStreetMap (free). Add GOOGLE_MAPS_API_KEY for Google's addresses and miles."} />
      <Check ok={calendarReady()} title="Google Calendar" text={calendarReady() ? "People can connect their calendars." : "Not set up. Needs the Google OAuth client id and secret."} />
      <Check ok={Boolean(process.env.CRON_SECRET)} title="Scheduled jobs" text={process.env.CRON_SECRET ? "Shoot reminders every 15 minutes, payroll on Thursdays." : "Add CRON_SECRET in Vercel so only Vercel can run the reminders."} />
      <div className="btns"><TestEmail /></div>
      </section>
      </div>
    </div>
  );
}
