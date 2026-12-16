// "Mark paid": every unpaid trip (or one person's) becomes one payout.
import { json } from "@/lib/http";
import { route } from "@/lib/api";
import { markPaid } from "@/lib/payroll";

export const POST = route(async ({ user, body }) => {
  return json(await markPaid({ by: user.id, userId: body.userId ? String(body.userId) : null }));
}, { admin: true });
