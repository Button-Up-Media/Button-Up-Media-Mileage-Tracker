"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, toast } from "@/client/api";
import { installed, isIOS, pushSupported, swRegistration } from "@/client/device";
import { enablePush } from "@/client/push";
import Icon from "./Icon";

// Asks the calendar for new shoots when the app opens (the server skips it if it looked in the last 10 minutes).
export function CalendarSync() {
  const router = useRouter();
  useEffect(() => {
    api("/api/calendar/sync", {}).then((d) => d.added > 0 && router.refresh()).catch(() => {});
  }, [router]);
  return null;
}

// A gentle card on the home screen when reminders can't reach this phone yet.
export function PushNudge() {
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    (async () => {
      if (Number(localStorage.getItem("mileage.nudge") || 0) > Date.now()) return;
      if (isIOS() && !installed()) return setState("install");
      if (!pushSupported() || Notification.permission !== "default") return;
      const reg = await swRegistration().catch(() => null);
      if (reg && !(await reg.pushManager.getSubscription())) setState("off");
    })();
  }, []);
  if (!state) return null;
  const hide = () => {
    localStorage.setItem("mileage.nudge", String(Date.now() + 7 * 86400000));
    setState(null);
  };
  async function on() {
    setBusy(true);
    try {
      await enablePush();
      toast("Reminders are on");
      setState(null);
    } catch {
      toast("Notifications weren't turned on", { bad: true });
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="notice rise">
      <span className="ic"><Icon name={state === "install" ? "phone" : "bell"} /></span>
      <div style={{ flex: 1 }}>
        <p>{state === "install" ? "Put Mileage on your Home Screen" : "Turn on shoot reminders"}</p>
        <small>{state === "install" ? "Reminders on iPhone only work from the Home Screen app." : "We'll ping you after a shoot to log the drive."}</small>
      </div>
      {state === "install" ? (
        <Link className="btn xs" href="/me#install">How</Link>
      ) : (
        <button className={"btn xs" + (busy ? " busy" : "")} type="button" onClick={on}>Turn on</button>
      )}
      <button className="icon-btn" type="button" onClick={hide} aria-label="Not now" style={{ width: 34, height: 34, background: "none" }}>
        <Icon name="x" size={18} />
      </button>
    </div>
  );
}

// "Skip" for a shoot that didn't involve driving.
export function DismissShoot({ eventId }) {
  const router = useRouter();
  return (
    <button className="link small" type="button" onClick={async () => {
      await api("/api/calendar/dismiss", { eventId }).catch(() => {});
      router.refresh();
    }}>No drive</button>
  );
}
