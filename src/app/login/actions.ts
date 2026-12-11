"use server";
import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { signIn } from "@/lib/auth";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { audit } from "@/lib/audit";
import { emailLayout, sendEmail } from "@/lib/email";
import {
  LOCK_MINUTES,
  MAX_FAILED,
  PASSWORD_MAX,
  checkNewPassword,
  createResetToken,
  createSession,
  dummyHash,
  hashPassword,
  readResetToken,
  verifyPassword,
} from "@/lib/password";

function safeCallback(v: FormDataEntryValue | null) {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : "/dashboard";
}

export async function emailSignIn(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) redirect("/login?error=email");
  try {
    await signIn("nodemailer", { email, redirectTo: safeCallback(formData.get("callbackUrl")) });
  } catch (e) {
    if (e instanceof AuthError) redirect("/login?error=send");
    throw e;
  }
}

export async function oauthSignIn(formData: FormData) {
  const provider = String(formData.get("provider"));
  if (!["google", "microsoft-entra-id"].includes(provider)) redirect("/login");
  await signIn(provider, { redirectTo: safeCallback(formData.get("callbackUrl")) });
}

// ── Adgangskode (valgfri) ─────────────────────────────────────────

const LOGIN_FAIL = (code: string, callback: string) =>
  redirect(`/login?mode=password&error=${code}${callback !== "/dashboard" ? `&callbackUrl=${encodeURIComponent(callback)}` : ""}`);

export async function passwordSignIn(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const callback = safeCallback(formData.get("callbackUrl"));
  if (!email || !password || password.length > PASSWORD_MAX) LOGIN_FAIL("password", callback);
  const user = await db.user.findUnique({ where: { email } });
  if (!user?.passwordHash || user.deletedAt || user.status === "SUSPENDED") {
    await verifyPassword(password, await dummyHash()); // samme svartid som et forkert kodeord
    return LOGIN_FAIL("password", callback);
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) LOGIN_FAIL("locked", callback);
  if (!(await verifyPassword(password, user.passwordHash))) {
    const failed = user.failedLogins + 1;
    const lock = failed >= MAX_FAILED;
    await db.user.update({
      where: { id: user.id },
      data: { failedLogins: lock ? 0 : failed, lockedUntil: lock ? new Date(Date.now() + LOCK_MINUTES * 60000) : null },
    });
    if (lock) await audit(user.id, "auth.password_locked", "User", user.id);
    LOGIN_FAIL(lock ? "locked" : "password", callback);
  }
  await db.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null } });
  await createSession(user.id);
  await audit(user.id, "auth.password_login", "User", user.id);
  redirect(callback);
}

/** Sender et nulstillingslink. Svarer altid ens, så man ikke kan se, om e-mailen findes. */
export async function requestPasswordReset(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    const user = await db.user.findUnique({ where: { email } });
    if (user && !user.deletedAt && user.status !== "SUSPENDED") {
      const token = await createResetToken(email);
      const url = `${env.appUrl.replace(/\/$/, "")}/login/reset?token=${token}`;
      const html = emailLayout(
        "Vælg en adgangskode / Choose a password",
        `<p>Klik på knappen for at vælge en ny adgangskode til Grvty. Linket virker i 30 minutter.</p>
         <p style="color:rgba(218,221,240,.62)">Click the button to choose a new Grvty password. The link is valid for 30 minutes.</p>
         <p style="font-size:13px;color:rgba(218,221,240,.5)">Har du ikke bedt om dette, kan du ignorere mailen. / If you did not request this, ignore this e-mail.</p>`,
        { label: "Vælg adgangskode / Choose password", url },
      );
      await sendEmail(email, "Vælg en adgangskode til Grvty / Choose a Grvty password", html, `Choose a password: ${url}`);
      await audit(user.id, "auth.password_reset_requested", "User", user.id);
    }
  }
  redirect("/login?mode=password&reset=sent");
}

export async function resetPassword(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const password = String(formData.get("password") ?? "");
  const repeat = String(formData.get("repeat") ?? "");
  const email = await readResetToken(token);
  if (!email) redirect("/login?mode=password&error=reset");
  const problem = checkNewPassword(password, repeat, email);
  if (problem) redirect(`/login/reset?token=${encodeURIComponent(token)}&error=${problem}`);
  if (!(await readResetToken(token, true))) redirect("/login?mode=password&error=reset");
  const user = await db.user.update({
    where: { email },
    data: {
      passwordHash: await hashPassword(password),
      passwordSetAt: new Date(),
      failedLogins: 0,
      lockedUntil: null,
      emailVerified: new Date(),
    },
  });
  // Alle gamle sessioner lukkes, når kodeordet nulstilles.
  await db.session.deleteMany({ where: { userId: user.id } });
  await audit(user.id, "auth.password_reset", "User", user.id);
  await createSession(user.id);
  redirect("/dashboard");
}
