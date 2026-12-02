"use server";
import { redirect } from "next/navigation";
import { authenticator } from "otplib";
import { db } from "@/lib/db";
import { currentSessionToken, requireUser } from "@/lib/session";
import { decryptSecret } from "@/lib/crypto";
import { audit } from "@/lib/audit";

authenticator.options = { window: 1 };

async function markSessionVerified() {
  const token = await currentSessionToken();
  if (token) await db.session.update({ where: { sessionToken: token }, data: { twoFactorVerified: true } });
}

export async function enableTwoFactor(formData: FormData) {
  const user = await requireUser({ allowPending: true, skipTwoFactor: true });
  const code = String(formData.get("code") ?? "").replace(/\s/g, "");
  if (!user.totpSecret || !authenticator.check(code, decryptSecret(user.totpSecret))) redirect("/security/2fa?error=1");
  await db.user.update({ where: { id: user.id }, data: { totpEnabled: true } });
  await markSessionVerified();
  await audit(user.id, "2fa.enabled", "User", user.id);
  redirect("/dashboard");
}

export async function verifyTwoFactor(formData: FormData) {
  const user = await requireUser({ allowPending: true, skipTwoFactor: true });
  const code = String(formData.get("code") ?? "").replace(/\s/g, "");
  const next = String(formData.get("next") ?? "/dashboard");
  if (!user.totpSecret || !authenticator.check(code, decryptSecret(user.totpSecret))) {
    await audit(user.id, "2fa.failed", "User", user.id);
    redirect("/security/2fa/verify?error=1");
  }
  await markSessionVerified();
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");
}
