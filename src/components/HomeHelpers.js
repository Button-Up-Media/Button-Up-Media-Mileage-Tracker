"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, toast } from "@/client/api";
import { installed, isIOS, pushSupported, swRegistration } from "@/client/device";
import { enablePush } from "@/client/push";
import Icon from "./Icon";
import Cover from "./Cover";
import Sheet from "./Sheet";
import InstallSteps from "./InstallSteps";

const later = (k) => {
  try {
    return Number(localStorage.getItem(k) || 0) > Date.now();
  } catch {
    return false;
  }
};
const snooze = (k, days) => {
  try {
    localStorage.setItem(k, String(Date.now() + days * 86400000));
  } catch {}
};

// Asks the calendar for new shoots when the app opens. At most once every 10 minutes per phone, so flipping
// between tabs doesn't wake the radio (the server looks every 15 minutes by itself anyway).
export function CalendarSync() {
  const router = useRouter();
  useEffect(() => {
    if (later("mileage.calsync")) return;
    snooze("mileage.calsync", 10 / 1440);
    api("/api/calendar/sync", {}).then((d) => d.added > 0 && router.refresh()).catch(() => {});
  }, [router]);
  return null;
}

// One card under the big button for whatever is still left to set up on this phone: the calendar first,
// then reminders. Each does its job right here in one tap, and each can be put off.
export function SetupNudges({ calendar = false }) {
  const [card, setCard] = useState(null);
  const [busy, setBusy] = useState(false);
  const [how, setHow] = useState(false);
  const pick = useCallback(async () => {
    if (calendar && !later("mileage.calnudge")) return setCard("calendar");
    if (later("mileage.nudge")) return setCard(null);
    if (isIOS() && !installed()) return setCard("install");
    if (!pushSupported() || Notification.permission !== "default") return setCard(null);
    const reg = await swRegistration().catch(() => null);
    setCard(reg && !(await reg.pushManager.getSubscription()) ? "push" : null);
  }, [calendar]);
  useEffect(() => { pick(); }, [pick]);
  if (!card) return null;
  const hide = () => {
    if (card === "calendar") snooze("mileage.calnudge", 30);
    else snooze("mileage.nudge", 7);
    pick();
  };
  async function on() {
    setBusy(true);
    try {
      await enablePush();
      toast("Reminders are on");
      setCard(null);
    } catch {
      toast("Notifications weren't turned on", { bad: true });
    } finally {
      setBusy(false);
    }
  }
  const text = {
    calendar: ["calendar", "Connect your work calendar", "Get a reminder to log the drive after each shoot."],
    install: ["phone", "Put Mileage on your Home Screen", "On iPhone, reminders only come from the Home Screen app."],
    push: ["bell", "Turn on shoot reminders", "One ping after each shoot to log the drive."],
  }[card];
  return (
    <div className="notice nudge rise">
      <span className="ic"><Icon name={text[0]} /></span>
      <div className="txt">
        <p>{text[1]}</p>
        <small>{text[2]}</small>
      </div>
      {card === "calendar" && <a className="btn xs" href="/api/calendar/connect?back=home">Connect</a>}
      {card === "install" && <button className="btn xs" type="button" onClick={() => setHow(true)}>Show me how</button>}
      {card === "push" && <button className={"btn xs" + (busy ? " busy" : "")} type="button" onClick={on}>Turn on</button>}
      <button className="x" type="button" onClick={hide} aria-label="Not now"><Icon name="x" size={18} /></button>
      {how && (
        <Sheet title="Add to Home Screen" onClose={() => setHow(false)}>
          <InstallSteps onInstalled={() => { setHow(false); pick(); }} />
        </Sheet>
      )}
    </div>
  );
}

// A shoot that's waiting to be logged, with its two answers as real buttons: log the drive, or say there wasn't one.
// "No drive" can be taken back until the page is left.
export function ShootCard({ id, title, when, name, color, logo, i = 0 }) {
  const [skipped, setSkipped] = useState(false);
  const [busy, setBusy] = useState(false);
  const href = `/log?event=${encodeURIComponent(id)}`;
  async function answer(undo) {
    setBusy(true);
    try {
      await api("/api/calendar/dismiss", { eventId: id, undo });
      setSkipped(!undo);
    } catch (e) {
      toast(e.message, { bad: true });
    } finally {
      setBusy(false);
    }
  }
  const art = (
    <>
      <Cover lg name={name} color={color} logo={logo} />
      <span className="t">{title}</span>
      <span className="s">{skipped ? "No drive. It won't remind you." : when}</span>
    </>
  );
  return (
    <div className={"shoot rise" + (skipped ? " skipped" : "")} style={{ "--i": i }}>
      {skipped ? <div className="top">{art}</div> : <Link className="top" href={href}>{art}</Link>}
      {skipped ? (
        <div className="acts"><button className={"btn xs dark" + (busy ? " busy" : "")} type="button" onClick={() => answer(true)}>Undo</button></div>
      ) : (
        <div className="acts">
          <Link className="btn xs" href={href}>Log drive</Link>
          <button className={"btn xs dark" + (busy ? " busy" : "")} type="button" onClick={() => answer(false)}>No drive</button>
        </div>
      )}
    </div>
  );
}
