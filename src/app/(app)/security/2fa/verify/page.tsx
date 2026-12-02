import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { Notice, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { verifyTwoFactor } from "../actions";

export default async function TwoFactorVerify({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const user = await requireUser({ allowPending: true, skipTwoFactor: true });
  if (!user.totpEnabled) redirect("/security/2fa");
  const t = await getTranslations("twofa");
  const { error, next } = await searchParams;
  return (
    <div className="mx-auto max-w-md">
      <PageHeader title={t("verifyTitle")} subtitle={t("verifyBody")} />
      <form action={verifyTwoFactor} className="card space-y-4">
        {error && <Notice tone="pink">{t("invalid")}</Notice>}
        <input type="hidden" name="next" value={next ?? "/dashboard"} />
        <input name="code" inputMode="numeric" autoComplete="one-time-code" placeholder={t("code")} className="input" required autoFocus />
        <SubmitButton className="btn-primary w-full">{t("verify")}</SubmitButton>
      </form>
    </div>
  );
}
