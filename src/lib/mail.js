// Email. Works with Resend (RESEND_API_KEY) or any SMTP server (SMTP_HOST etc., e.g. a Google Workspace app password).
// With neither set, emails are skipped and logged, and the app keeps working.
export const mailReady = () => Boolean(process.env.RESEND_API_KEY || process.env.SMTP_HOST);
const from = () => process.env.MAIL_FROM || (process.env.SMTP_USER ? `Mileage <${process.env.SMTP_USER}>` : "Mileage <mileage@buttonupmedia.com>");

let transport;
async function smtp() {
  if (!transport) {
    const { default: nodemailer } = await import("nodemailer");
    const port = Number(process.env.SMTP_PORT || 465);
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
  }
  return transport;
}

export async function sendMail({ to, subject, html, text }) {
  const list = (Array.isArray(to) ? to : [to]).filter(Boolean);
  if (!list.length) return { sent: false, skipped: "nobody to send to" };
  if (!mailReady()) {
    console.log(`[mail skipped: not set up] to=${list.join(",")} subject=${subject}`);
    return { sent: false, skipped: "email isn't set up" };
  }
  try {
    if (process.env.RESEND_API_KEY) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: from(), to: list, subject, html, text }),
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) throw new Error("resend " + res.status + " " + (await res.text()).slice(0, 200));
    } else {
      await (await smtp()).sendMail({ from: from(), to: list.join(", "), subject, html, text });
    }
    return { sent: true };
  } catch (e) {
    console.error("mail failed:", String(e.message || e).slice(0, 300));
    return { sent: false, skipped: "the email service said no" };
  }
}
