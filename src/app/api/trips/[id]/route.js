import { fail, json } from "@/lib/http";
import { route } from "@/lib/api";
import { deleteTrip, editTrip, tripById } from "@/lib/trips";

// The person who logged it can take it back until it's paid. Admins can always remove it.
export const DELETE = route(async ({ user, params }) => {
  const t = await tripById(params.id);
  if (!t) return fail("That trip is gone.", 404);
  const admin = user.role === "admin";
  if (!admin && t.user_id !== user.id) return fail("Not yours", 403);
  if (!admin && t.status === "paid") return fail("This trip was already paid. Ask an admin to change it.");
  await deleteTrip(t.id);
  return json({ ok: true });
});

export const PATCH = route(async ({ user, body, params }) => {
  return json({ trip: await editTrip(params.id, body, user.id) });
}, { admin: true });
