"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api, toast } from "@/client/api";
import { installed, isIOS } from "@/client/device";
import { firstName } from "@/lib/format";
import AddressSearch from "./AddressSearch";
import InstallSteps from "./InstallSteps";
import PushToggle from "./PushToggle";
import Mark from "./Mark";
import Icon from "./Icon";

const ALL = ["hello", "home", "calendar", "install", "notify", "done"];

function Check() {
  return (
    <div className="check"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></div>
  );
}

// The first-run setup, told like a story: one screen per step, a progress bar on top.
export default function Wizard({ name, start, home, calendar, calendarReady }) {
  const router = useRouter();
  const [step, setStep] = useState(start);
  const [place, setPlace] = useState(null);
  const [editHome, setEditHome] = useState(!home.address);
  const [busy, setBusy] = useState(false);
  const [pushOn, setPushOn] = useState(false);
  const [inApp, setInApp] = useState(false);
  const [ios, setIos] = useState(false);
  useEffect(() => { setInApp(installed()); setIos(isIOS()); }, []);

  // A step with nothing to do on this device is left out, so nobody taps through an empty screen: the calendar while
  // it isn't switched on, and reminders on an iPhone that isn't running the Home Screen app yet (Home offers them there).
  const steps = useMemo(
    () => ALL.filter((s) => (s !== "calendar" || calendar || calendarReady) && (s !== "notify" || !ios || inApp)),
    [calendar, calendarReady, ios, inApp],
  );
  const counted = steps.filter((s) => s !== "hello" && s !== "done");
  const after = useCallback((s) => ALL.slice(ALL.indexOf(s) + 1).find((x) => steps.includes(x)) || "done", [steps]);

  const go = useCallback((s) => { setStep(s); window.scrollTo({ top: 0 }); }, []);
  const mark = (setup) => api("/api/me", { setup }).catch(() => {});
  const next = () => go(after(step));
  useEffect(() => { if (!steps.includes(step)) setStep(after(step)); }, [steps, step, after]);

  // Back from Google's calendar screen in another window: check again.
  useEffect(() => {
    if (step !== "calendar" || calendar) return;
    const on = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, [step, calendar, router]);
  useEffect(() => { if (step === "done") mark({ done: true }); }, [step]);
  useEffect(() => { if (step === "install" && inApp) mark({ install: "done" }); }, [step, inApp]);

  async function saveHome() {
    setBusy(true);
    try {
      await api("/api/me", { home: { place, label: "Home" } });
      next();
    } catch (e) {
      toast(e.message, { bad: true });
    } finally {
      setBusy(false);
    }
  }

  const at = counted.indexOf(step);
  const count = `Step ${at + 1} of ${counted.length}`;
  const yellow = step === "hello" || step === "done";
  return (
    <main className={"wiz" + (yellow ? " y" : "")}>
      <div className="wiz-bars" aria-hidden="true">
        {counted.map((s, i) => <span key={s} className={at >= i || step === "done" ? "on" : ""} />)}
      </div>
      <div className="wiz-stage">
        <div className="wiz-step" key={step}>
          {step === "hello" && (
            <>
              <span className="art" style={{ display: "block" }}><Mark /></span>
              <p className="eyebrow">Welcome to Mileage</p>
              <h1>Hey {firstName(name)}.</h1>
              <p className="lede">Log your work drives, and the miles land on your paycheck. A few quick steps and you're set.</p>
            </>
          )}
          {step === "home" && (
            <>
              <p className="eyebrow">{count}</p>
              <h1>Where do you leave from?</h1>
              <p className="lede">Your home base. Every trip starts here, unless you change it when you log one.</p>
              {!editHome ? (
                <div className="picked"><span className="pin"><Icon name="home" /></span><div><b>{home.label || "Home"}</b><small>{home.address}</small></div></div>
              ) : (
                <AddressSearch value={place} onPick={setPlace} placeholder="Your home address" label="Home address" autoFocus />
              )}
            </>
          )}
          {step === "calendar" && (
            <>
              <p className="eyebrow">{count}</p>
              <h1>Connect your work calendar.</h1>
              <p className="lede">When a shoot is on your Google Calendar, like "Brewing Buddha shoot", Mileage reminds you to log the drive once it's over.</p>
              {calendar && (
                <div className="state"><span className="ic on"><Icon name="check" stroke={2.6} /></span><div>Connected<small>{calendar.email}</small></div></div>
              )}
            </>
          )}
          {step === "install" && (
            <>
              <p className="eyebrow">{count}</p>
              <h1>Put it on your Home Screen.</h1>
              <p className="lede">Mileage opens like an app, and it's how reminders reach your phone.</p>
              <InstallSteps onInstalled={() => setInApp(true)} />
              {ios && !inApp && (
                <p className="small mute" style={{ marginTop: 14 }}>The Home Screen app asks you to sign in once more. After that it offers to turn on reminders.</p>
              )}
            </>
          )}
          {step === "notify" && (
            <>
              <p className="eyebrow">{count}</p>
              <h1>Turn on reminders.</h1>
              <p className="lede">One ping after each shoot to log the drive. Nothing else.</p>
              <PushToggle big onOn={() => setPushOn(true)} />
            </>
          )}
          {step === "done" && (
            <>
              <Check />
              <p className="eyebrow">All set</p>
              <h1>You're in, {firstName(name)}.</h1>
              <p className="lede">Hit the yellow button any time you drive for work. That's it.</p>
            </>
          )}
        </div>
      </div>
      <div className="wiz-nav">
        {step === "hello" && <button className="btn" type="button" onClick={next}>Let's go <Icon name="right" /></button>}
        {step === "home" && (
          !editHome ? (
            <>
              <button className="btn ghost" type="button" onClick={() => setEditHome(true)}>Change</button>
              <button className="btn" type="button" onClick={next}>Continue</button>
            </>
          ) : (
            <button className={"btn" + (busy ? " busy" : "")} type="button" disabled={!place} onClick={saveHome}>Save and continue</button>
          )
        )}
        {step === "calendar" && (
          calendar ? (
            <button className="btn" type="button" onClick={next}>Continue</button>
          ) : (
            <>
              <button className="btn ghost" type="button" onClick={() => { mark({ calendar: "skipped" }); next(); }}>Skip for now</button>
              <a className="btn" href="/api/calendar/connect?back=welcome"><Icon name="calendar" /> Connect</a>
            </>
          )
        )}
        {step === "install" && (
          inApp ? (
            <button className="btn" type="button" onClick={next}>Continue</button>
          ) : (
            <>
              <button className="btn ghost" type="button" onClick={() => { mark({ install: "skipped" }); next(); }}>Skip</button>
              <button className="btn" type="button" onClick={() => { mark({ install: "done" }); next(); }}>Done it</button>
            </>
          )
        )}
        {step === "notify" && (
          pushOn ? (
            <button className="btn" type="button" onClick={next}>Continue</button>
          ) : (
            <button className="btn ghost" type="button" onClick={() => { mark({ notify: "skipped" }); next(); }}>Not now</button>
          )
        )}
        {step === "done" && (
          <>
            <button className="btn ghost" type="button" onClick={async () => { await mark({ done: true }); router.replace("/"); router.refresh(); }}>Home</button>
            <button className="btn" type="button" onClick={async () => { await mark({ done: true }); router.replace("/log"); router.refresh(); }}>Log a trip</button>
          </>
        )}
      </div>
    </main>
  );
}
