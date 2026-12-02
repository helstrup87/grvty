import { getTranslations, getLocale } from "next-intl/server";
import { getFeeRate } from "@/lib/settings";
import { env } from "@/lib/env";
import { formatNumber } from "@/lib/money";
import { Card, Notice } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { updateFeeRate } from "../actions";

export default async function AdminSettings({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const t = await getTranslations("adminPages");
  const tc = await getTranslations("common");
  const locale = await getLocale();
  const sp = await searchParams;
  const fee = await getFeeRate();
  return (
    <div className="space-y-6">
      {sp.saved && <Notice tone="cyan">{tc("saved")}</Notice>}
      {sp.error && <Notice tone="pink">{tc("error")}</Notice>}
      <Card title={t("feeTitle")}>
        <p className="mb-4 text-sm text-ink-3">{t("feeBody")}</p>
        <form action={updateFeeRate} className="flex items-end gap-3">
          <div>
            <span className="label">{t("feePct")}</span>
            <input name="feePct" defaultValue={formatNumber(fee.mul(100), "en", 2)} className="input w-32" />
          </div>
          <SubmitButton confirm={t("feeConfirm")}>{tc("save")}</SubmitButton>
        </form>
        <p className="mt-2 text-xs text-ink-4">{t("current")}: {formatNumber(fee.mul(100), locale, 2)} %</p>
      </Card>
      <Card title={t("system")}>
        <ul className="space-y-1 text-sm">
          <li>AI (Claude): {env.aiEnabled ? `✓ ${env.aiModel}` : "– (ANTHROPIC_API_KEY)"}</li>
          <li>Google: {env.googleEnabled ? "✓" : "–"} · Microsoft: {env.microsoftEnabled ? "✓" : "–"}</li>
          <li>{t("storage")}: {process.env.STORAGE_DRIVER ?? "local"}</li>
          <li>{t("cron")}: {env.cronSecret ? "✓" : "– (CRON_SECRET)"}</li>
          <li>{t("prepared")}</li>
        </ul>
      </Card>
    </div>
  );
}
