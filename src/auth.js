import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import authConfig from "./auth.config";
import { allow, clear } from "@/lib/limits";
import { cleanEmail, passwordHashFor, upsertGoogleUser, userByEmail } from "@/lib/users";
import { announcePending } from "@/lib/tokens";
import { baseUrl } from "@/lib/base";

class BadLogin extends CredentialsSignin { code = "bad"; }
class TooMany extends CredentialsSignin { code = "slow"; }
class Disabled extends CredentialsSignin { code = "off"; }

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    ...authConfig.providers,
    Credentials({
      id: "password",
      name: "Email and password",
      credentials: { email: {}, password: {} },
      async authorize(creds) {
        const email = cleanEmail(creds?.email);
        const password = String(creds?.password || "");
        if (!email || !password || password.length > 200) throw new BadLogin();
        if (!(await allow("login:" + email, 8, 15))) throw new TooMany();
        const row = await passwordHashFor(email);
        if (!row?.password_hash || !(await bcrypt.compare(password, row.password_hash))) throw new BadLogin();
        if (row.status === "disabled") throw new Disabled();
        await clear("login:" + email);
        return { id: row.id, email };
      },
    }),
  ],
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider === "password") return true; // authorize() already checked
      if (account?.provider !== "google") return false;
      // Google must vouch for the email. Then the account is made (or found) and checked.
      if (profile?.email_verified !== true || !profile?.email) return false;
      const before = await userByEmail(profile.email);
      const u = await upsertGoogleUser(profile);
      // Someone new who needs an admin's OK: let the admins know right away.
      if (u?.status === "pending" && !before?.email_verified) announcePending(u, await baseUrl()).catch(() => {});
      return Boolean(u && u.status !== "disabled");
    },
    async jwt({ token, user, account }) {
      if (account && user) {
        token.uid = account.provider === "password" ? user.id : (await userByEmail(user.email))?.id;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) session.user.id = token.uid || null;
      return session;
    },
  },
});
