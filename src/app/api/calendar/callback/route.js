// Google sends people back here after they allow (or refuse) calendar access. The signed state says who it was.
// Still signed in in this window: straight back to the screen they started from, which shows a short message.
// No session here (some phones open Google in a separate browser window): a page that says to go back to the app.
import { NextResponse } from "next/server";
import { appUrl } from "@/lib/http";
import { unseal } from "@/lib/secure";
import { currentUser } from "@/lib/session";
import { BACK, backKey, finishConnect, syncCalendar } from "@/lib/calendar";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const base = appUrl(req);
  const q = new URL(req.url).searchParams;
  const state = unseal("calendar", q.get("state"));
  const back = backKey(state?.back);
  const me = await currentUser().catch(() => null);
  const here = Boolean(me && (!state?.uid || me.id === state.uid));
  // The result is one of a few short codes; the screen it lands on has the words for each.
  const done = (result) => NextResponse.redirect(here
    ? `${base}${BACK[back]}?calendar=${result}`
    : `${base}/calendar-connected?back=${back}&${result === "ok" ? "ok=1" : "error=" + result}`);
  if (!state?.uid) return done("expired");
  if (q.get("error") || !q.get("code")) return done("denied");
  try {
    await finishConnect(base, q.get("code"), state.uid);
  } catch (e) {
    console.error("calendar connect:", String(e.message || e).slice(0, 200));
    return done(e.code === "box" ? "box" : "failed");
  }
  try {
    await syncCalendar(state.uid);
  } catch (e) {
    console.error("first calendar sync:", String(e.message || e).slice(0, 200));
  }
  return done("ok");
}
