"use client";
import { useEffect } from "react";
import { toast } from "@/client/api";

const SAID = {
  ok: "Calendar connected",
  denied: "Google didn't give calendar access",
  expired: "That took too long. Tap Connect again.",
  setup: "Calendar connections aren't switched on yet",
  box: "Tick the calendar box on Google's screen, then connect again",
  failed: "Couldn't connect the calendar. Tap Connect again.",
};

// Coming back from Google's calendar screen: say how it went, then tidy the address bar.
export default function ReturnNote() {
  useEffect(() => {
    const url = new URL(window.location.href);
    const result = url.searchParams.get("calendar");
    if (!result) return;
    url.searchParams.delete("calendar");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    // A beat later, so it lands after the page (and the opening screen, on a cold start) has settled.
    setTimeout(() => toast(SAID[result] || SAID.failed, { bad: result !== "ok" }), 950);
  }, []);
  return null;
}
