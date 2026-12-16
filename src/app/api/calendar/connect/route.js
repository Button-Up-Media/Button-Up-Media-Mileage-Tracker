// Sends the person to Google to allow read-only access to their calendar.
import { NextResponse } from "next/server";
import { appUrl } from "@/lib/http";
import { currentUser } from "@/lib/session";
import { calendarReady, connectUrl } from "@/lib/calendar";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const u = await currentUser();
  const base = appUrl(req);
  if (!u) return NextResponse.redirect(base + "/login");
  const back = new URL(req.url).searchParams.get("back") === "welcome" ? "welcome" : "me";
  if (!calendarReady()) return NextResponse.redirect(`${base}/calendar-connected?error=setup&back=${back}`);
  return NextResponse.redirect(connectUrl(base, u.id, back));
}
