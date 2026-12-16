// Undo a payout: its trips go back to unpaid.
import { json } from "@/lib/http";
import { route } from "@/lib/api";
import { undoPayout } from "@/lib/payroll";

export const DELETE = route(async ({ params }) => {
  await undoPayout(params.id);
  return json({ ok: true });
}, { admin: true });
