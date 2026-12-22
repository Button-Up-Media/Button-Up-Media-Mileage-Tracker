// Sends the person to Google to allow read-only access to their calendar.
import { NextResponse } from "next/server";
import { appUrl } from "@/lib/http";
import { currentUser } from "@/lib/session";
import { BACK, backKey, calendarReady, connectUrl } from "@/lib/calendar";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const u = await currentUser();
  const base = appUrl(req);
  if (!u) return NextResponse.redirect(base + "/login");
  const back = backKey(new URL(req.url).searchParams.get("back"));
  if (!calendarReady()) return NextResponse.redirect(`${base}${BACK[back]}?calendar=setup`);
  return NextResponse.redirect(connectUrl(base, u.id, back, u.email));
}
