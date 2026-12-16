// Google sends people back here after they allow (or refuse) calendar access. The signed state says who it was,
// so this also works when the phone opened Google in a separate browser window without the app's cookies.
import { NextResponse } from "next/server";
import { appUrl } from "@/lib/http";
import { unseal } from "@/lib/secure";
import { finishConnect, syncCalendar } from "@/lib/calendar";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const base = appUrl(req);
  const q = new URL(req.url).searchParams;
  const state = unseal("calendar", q.get("state"));
  const back = state?.back === "welcome" ? "welcome" : "me";
  const done = (extra) => NextResponse.redirect(`${base}/calendar-connected?back=${back}${extra}`);
  if (!state?.uid) return done("&error=expired");
  if (q.get("error") || !q.get("code")) return done("&error=denied");
  try {
    await finishConnect(base, q.get("code"), state.uid);
  } catch (e) {
    console.error("calendar connect:", String(e.message || e).slice(0, 200));
    return done("&error=" + encodeURIComponent(String(e.message || "failed").slice(0, 140)));
  }
  try {
    await syncCalendar(state.uid);
  } catch (e) {
    console.error("first calendar sync:", String(e.message || e).slice(0, 200));
  }
  return done("&ok=1");
}
