// Admin checks: send a test email to yourself, or send the payroll reminder now.
import { appUrl, fail, json } from "@/lib/http";
import { route } from "@/lib/api";
import { mailReady, sendMail } from "@/lib/mail";
import { sendPayrollNotice } from "@/lib/payroll";

export const POST = route(async ({ req, user, body }) => {
  if (body.kind === "email") {
    if (!mailReady()) return fail("Email isn't set up yet. Add RESEND_API_KEY or the SMTP settings in Vercel.");
    const r = await sendMail({
      to: user.email,
      subject: "Mileage test email",
      html: "<p>Email from Mileage works. Trip and payroll emails will come from this address.</p>",
      text: "Email from Mileage works.",
    });
    return r.sent ? json({ ok: true }) : fail(r.skipped || "That didn't send.");
  }
  if (body.kind === "payroll") return json(await sendPayrollNotice({ base: appUrl(req), force: true }));
  return fail("Unknown test");
}, { admin: true });
