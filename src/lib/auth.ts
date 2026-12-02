import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Nodemailer from "next-auth/providers/nodemailer";
import Google from "next-auth/providers/google";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";
import type { Provider } from "next-auth/providers";
import { db } from "./db";
import { env } from "./env";
import { emailLayout, sendEmail } from "./email";

// Auth.js builds redirect URLs from the incoming request. Inside a container the server
// listens on 0.0.0.0, which would leak into redirects – so always use the public APP_URL.
if (!process.env.AUTH_URL && process.env.APP_URL) process.env.AUTH_URL = process.env.APP_URL;

const providers: Provider[] = [
  Nodemailer({
    server: env.emailServer,
    from: env.emailFrom,
    maxAge: 30 * 60, // magic links valid for 30 minutes
    async sendVerificationRequest({ identifier, url }) {
      const html = emailLayout(
        "Log ind på Grvty / Sign in to Grvty",
        `<p>Klik på knappen for at logge ind. Linket virker i 30 minutter.</p>
         <p style="color:rgba(218,221,240,.62)">Click the button to sign in. The link is valid for 30 minutes.</p>
         <p style="font-size:13px;color:rgba(218,221,240,.5)">Har du ikke bedt om dette, kan du ignorere mailen. / If you did not request this, ignore this e-mail.</p>`,
        { label: "Log ind / Sign in", url },
      );
      const ok = await sendEmail(identifier, "Log ind på Grvty / Sign in to Grvty", html, `Sign in: ${url}`);
      if (!ok) throw new Error("Could not send sign-in e-mail");
    },
  }),
];
if (env.googleEnabled) providers.push(Google({ allowDangerousEmailAccountLinking: true }));
if (env.microsoftEnabled)
  providers.push(
    MicrosoftEntraID({
      issuer: process.env.AUTH_MICROSOFT_ENTRA_ID_ISSUER,
      allowDangerousEmailAccountLinking: true,
    }),
  );

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(db),
  session: { strategy: "database", maxAge: 30 * 24 * 60 * 60 },
  providers,
  pages: { signIn: "/login", verifyRequest: "/login/check-email", error: "/login" },
  callbacks: {
    async signIn({ user }) {
      if (!user.email) return false;
      const existing = await db.user.findUnique({ where: { email: user.email.toLowerCase() } });
      if (existing && (existing.status === "SUSPENDED" || existing.deletedAt)) return false;
      return true;
    },
    // Always redirect to the public APP_URL – never to the container's internal address.
    async redirect({ url, baseUrl }) {
      const base = (process.env.APP_URL ?? baseUrl).replace(/\/$/, "");
      if (url.startsWith("/")) return `${base}${url}`;
      try {
        const u = new URL(url);
        return `${base}${u.pathname}${u.search}`;
      } catch {
        return base;
      }
    },
    async session({ session, user }) {
      session.user.id = user.id;
      return session;
    },
  },
  events: {
    // E-mails in ADMIN_EMAILS become admins – also existing users (e.g. if the variable was set later).
    async signIn({ user }) {
      if (!user.id || !user.email || !env.adminEmails.includes(user.email.toLowerCase())) return;
      const u = await db.user.findUnique({ where: { id: user.id } });
      if (u && !u.isAdmin) {
        await db.user.update({
          where: { id: u.id },
          data: { isAdmin: true, ...(u.status !== "APPROVED" ? { status: "APPROVED", approvedAt: new Date() } : {}) },
        });
      }
    },
    async createUser({ user }) {
      if (!user.id || !user.email) return;
      const email = user.email.toLowerCase();
      if (env.adminEmails.includes(email)) {
        await db.user.update({
          where: { id: user.id },
          data: { isAdmin: true, status: "APPROVED", approvedAt: new Date() },
        });
      }
    },
  },
});
