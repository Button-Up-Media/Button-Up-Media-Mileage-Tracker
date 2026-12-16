// Shared sign-in settings. This file also runs in middleware (edge), so it must not touch the database.
import Google from "next-auth/providers/google";

export const GOOGLE_READY = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);

export default {
  // Any Google account can sign in (work or personal Gmail). Accounts outside buttonupmedia.com wait for an admin's OK.
  providers: GOOGLE_READY ? [Google({ authorization: { params: { prompt: "select_account" } } })] : [],
  pages: { signIn: "/login", error: "/login" },
  // Phones stay signed in for 90 days, so the Home Screen app opens straight to the trip form.
  session: { strategy: "jwt", maxAge: 90 * 24 * 60 * 60 },
  trustHost: true,
};
