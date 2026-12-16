"use client";
import { useEffect, useState } from "react";
import { installed, isAndroid, isIOS } from "@/client/device";
import Icon from "./Icon";

// How to put Mileage on the Home Screen, for the phone in someone's hand.
export default function InstallSteps({ onInstalled }) {
  const [kind, setKind] = useState("loading");
  const [prompt, setPrompt] = useState(null);
  useEffect(() => {
    const pick = () => setKind(installed() ? "done" : isIOS() ? "ios" : isAndroid() ? "android" : "desktop");
    pick();
    const take = () => setPrompt(window.__installPrompt || null);
    take();
    window.addEventListener("mileage:installable", take);
    const done = () => { setKind("done"); onInstalled?.(); };
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("mileage:installable", take);
      window.removeEventListener("appinstalled", done);
    };
  }, [onInstalled]);

  async function install() {
    if (!prompt) return;
    prompt.prompt();
    const r = await prompt.userChoice.catch(() => null);
    window.__installPrompt = null;
    setPrompt(null);
    if (r?.outcome === "accepted") { setKind("done"); onInstalled?.(); }
  }

  if (kind === "loading") return null;
  if (kind === "done") {
    return (
      <div className="state">
        <span className="ic on"><Icon name="check" stroke={2.6} /></span>
        <div>You're in the app<small>Mileage is on your Home Screen.</small></div>
      </div>
    );
  }
  if (prompt) {
    return (
      <button className="btn block" type="button" onClick={install}><Icon name="install" /> Install Mileage</button>
    );
  }
  if (kind === "ios") {
    return (
      <ol className="steps">
        <li style={{ "--i": 0 }}><span>Tap <b>Share</b> <Icon name="share" /> in Safari's toolbar</span></li>
        <li style={{ "--i": 1 }}><span>Scroll down and tap <b>Add to Home Screen</b></span></li>
        <li style={{ "--i": 2 }}><span>Tap <b>Add</b>, then open <b>Mileage</b> from your Home Screen</span></li>
      </ol>
    );
  }
  if (kind === "android") {
    return (
      <ol className="steps">
        <li style={{ "--i": 0 }}><span>Tap the <b>⋮</b> menu in Chrome</span></li>
        <li style={{ "--i": 1 }}><span>Tap <b>Add to Home screen</b> (or <b>Install app</b>)</span></li>
        <li style={{ "--i": 2 }}><span>Open <b>Mileage</b> from your Home Screen</span></li>
      </ol>
    );
  }
  return (
    <ol className="steps">
      <li style={{ "--i": 0 }}><span>Open this page on your phone, signed in with the same account</span></li>
      <li style={{ "--i": 1 }}><span>iPhone: Safari, <b>Share</b> <Icon name="share" />, <b>Add to Home Screen</b></span></li>
      <li style={{ "--i": 2 }}><span>Android: Chrome, <b>⋮</b>, <b>Add to Home screen</b></span></li>
    </ol>
  );
}
