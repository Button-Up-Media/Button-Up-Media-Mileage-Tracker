"use client";
import { useEffect } from "react";

// Registers the service worker once the page is idle (it only handles notifications), and keeps Android/desktop
// Chrome's "Install app" offer so the setup steps can show a one-tap Install button.
export default function SWRegister() {
  useEffect(() => {
    const keep = (e) => {
      e.preventDefault();
      window.__installPrompt = e;
      window.dispatchEvent(new Event("mileage:installable"));
    };
    window.addEventListener("beforeinstallprompt", keep);
    const go = () => navigator.serviceWorker?.register("/sw.js", { scope: "/" }).catch(() => {});
    const id = "requestIdleCallback" in window ? requestIdleCallback(go, { timeout: 4000 }) : setTimeout(go, 1500);
    return () => {
      window.removeEventListener("beforeinstallprompt", keep);
      if ("cancelIdleCallback" in window) cancelIdleCallback(id);
      else clearTimeout(id);
    };
  }, []);
  return null;
}
