import { redirect } from "next/navigation";
import { authenticator } from "otplib";
import QRCode from "qrcode";
import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { Notice, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { enableTwoFactor } from "./actions";

export default async function TwoFactorSetup({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser({ allowPending: true, skipTwoFactor: true });
  if (user.totpEnabled) redirect("/security/2fa/verify");
  const t = await getTranslations("twofa");
  let secret = user.totpSecret ? decryptSecret(user.totpSecret) : null;
  if (!secret) {
    secret = authenticator.generateSecret();
    await db.user.update({ where: { id: user.id }, data: { totpSecret: encryptSecret(secret) } });
  }
  const uri = authenticator.keyuri(user.email, "Grvty", secret);
  const qr = await QRCode.toDataURL(uri, { margin: 1, width: 220 });
  const { error } = await searchParams;
  return (
    <div className="mx-auto max-w-lg">
      <PageHeader title={t("setupTitle")} subtitle={t("setupBody")} />
      <div className="card space-y-5">
        {error && <Notice tone="pink">{t("invalid")}</Notice>}
        <p className="text-sm">{t("scan")}</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qr} alt="QR" className="rounded-xl bg-white p-2" width={220} height={220} />
        <div className="text-xs text-ink-3">
          {t("secret")} <code className="break-all text-ink">{secret}</code>
        </div>
        <form action={enableTwoFactor} className="flex gap-2">
          <input name="code" inputMode="numeric" autoComplete="one-time-code" placeholder={t("code")} className="input" required />
          <SubmitButton>{t("enable")}</SubmitButton>
        </form>
      </div>
    </div>
  );
}
