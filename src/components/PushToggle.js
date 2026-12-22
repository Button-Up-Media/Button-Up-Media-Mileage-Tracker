"use client";
import { useCallback, useEffect, useState } from "react";
import { api, toast } from "@/client/api";
import { deviceLabel, installed, isIOS, pushSupported, swRegistration } from "@/client/device";
import { enablePush } from "@/client/push";
import Icon from "./Icon";

// Notifications for this device. It only asks for permission when someone taps "Turn on".
export default function PushToggle({ onOn, big = false, why = "for shoot reminders" }) {
  const [state, setState] = useState("loading");
  const [busy, setBusy] = useState(false);
  const [sub, setSub] = useState(null);
  const [key, setKey] = useState(null);
  const [others, setOthers] = useState([]);

  const load = useCallback(async () => {
    if (!pushSupported()) return setState(isIOS() && !installed() ? "install" : "none");
    try {
      const reg = await swRegistration();
      const s = await reg.pushManager.getSubscription();
      const r = await api("/api/push", { action: "key", endpoint: s?.endpoint || "" });
      setKey(r.key);
      setSub(s);
      setOthers((r.devices || []).filter((d) => !d.mine).map((d) => d.label));
      if (s && !(r.devices || []).some((d) => d.mine)) {
        // The server forgot this device (it stopped taking notifications). Sign it up again quietly.
        await api("/api/push", { action: "subscribe", subscription: s.toJSON(), label: deviceLabel() }).catch(() => {});
      }
      if (Notification.permission === "denied") return setState("blocked");
      setState(s ? "on" : "off");
      if (s) onOn?.();
    } catch {
      setState("none");
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);

  async function turnOn() {
    setBusy(true);
    try {
      const s = await enablePush();
      setSub(s);
      setState("on");
      toast("Notifications are on. We sent a test.");
      onOn?.();
    } catch {
      if ("Notification" in window && Notification.permission === "denied") setState("blocked");
      toast("Notifications weren't turned on.", { bad: true });
    } finally {
      setBusy(false);
    }
  }
  async function test() {
    setBusy(true);
    try {
      await api("/api/push", { action: "test", endpoint: sub.endpoint });
      toast("Test sent to this " + deviceLabel());
    } catch (e) {
      toast(e.message, { bad: true });
    } finally {
      setBusy(false);
    }
  }
  async function off() {
    setBusy(true);
    try {
      await api("/api/push", { action: "unsubscribe", endpoint: sub.endpoint });
      await sub.unsubscribe().catch(() => {});
      setSub(null);
      setState("off");
      toast("Notifications are off on this device");
    } catch (e) {
      toast(e.message, { bad: true });
    } finally {
      setBusy(false);
    }
  }

  const tip = {
    loading: "Checking this device…",
    install: "On iPhone, notifications work from the Home Screen app. Add Mileage to your Home Screen, open it from there, then turn them on.",
    none: "This browser can't show notifications. Use Safari on iPhone (from the Home Screen) or Chrome on Android.",
    blocked: "Notifications are blocked for Mileage on this device. Allow them in your phone's Settings (Notifications, Mileage), then come back.",
    off: "Off on this " + (typeof navigator === "undefined" ? "device" : deviceLabel()) + ". Turn them on " + why + ".",
    on: "On for this " + (typeof navigator === "undefined" ? "device" : deviceLabel()) + ".",
  }[state];

  return (
    <div>
      <div className="state">
        <span className={"ic" + (state === "on" ? " on" : "")}><Icon name={state === "on" ? "check" : "bell"} stroke={2.4} /></span>
        <div>
          {state === "on" ? "Notifications on" : state === "loading" ? "Notifications" : "Notifications off"}
          <small>{tip}{others.length && state !== "loading" ? " Also on: " + others.join(", ") + "." : ""}</small>
        </div>
      </div>
      <div className="btns" style={{ marginTop: 0 }}>
        {(state === "off") && (
          <button className={"btn" + (big ? " block" : "") + (busy ? " busy" : "")} type="button" onClick={turnOn} disabled={!key}>
            <Icon name="bell" /> Turn on notifications
          </button>
        )}
        {state === "on" && (
          <>
            <button className={"btn sm dark" + (busy ? " busy" : "")} type="button" onClick={test}>Send a test</button>
            <button className="btn sm ghost" type="button" onClick={off} disabled={busy}>Turn off here</button>
          </>
        )}
      </div>
    </div>
  );
}
