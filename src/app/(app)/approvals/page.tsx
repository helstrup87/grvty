import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Check, ChevronRight, Clock, Coins } from "lucide-react";
import { requireUser } from "@/lib/session";
import { clientNextSteps } from "@/lib/next-steps";
import { Card, Celebrate, Empty, PageHeader } from "@/components/ui";
import { NextStepRow } from "@/components/ds/next-step";
import { SubmitButton } from "@/components/submit-button";
import { approveSelected } from "./actions";

const selectable = (key: string) => key.startsWith("time:") || key.startsWith("basis:");

/**
 * Godkendelser: én indbakke. Uger og fakturagrundlag kan krydses af og godkendes samlet
 * (knappen ligger fast over bundbjælken på mobil). SoW, ændringer og milepæle åbnes og læses enkeltvis.
 */
export default async function ApprovalsPage({ searchParams }: { searchParams: Promise<{ approved?: string }> }) {
  const user = await requireUser();
  const { approved } = await searchParams;
  const t = await getTranslations("approvals");
  const td = await getTranslations("dash");
  const steps = (await clientNextSteps(user)).filter((s) => s.icon !== "match" && s.icon !== "nda");
  const quick = steps.filter((s) => selectable(s.key));
  const read = steps.filter((s) => !selectable(s.key));
  const n = Number(approved) || 0;

  return (
    <div className="space-y-3 sm:space-y-5">
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      {n > 0 && <Celebrate title={td("approvedN", { n })}>{td("approvedHint")}</Celebrate>}
      {steps.length === 0 && <Empty title={t("empty")}>{t("emptyHint")}</Empty>}

      {read.length > 0 && (
        <Card title={t("readFirst")} actions={<span className="text-xs text-ink-4">{read.length}</span>}>
          <div className="-my-1">
            {read.map((s) => (
              <NextStepRow key={s.key} icon={s.icon} tone={s.tone} title={s.title} meta={s.meta} href={s.href} action={s.action} />
            ))}
          </div>
        </Card>
      )}

      {quick.length > 0 && (
        <form action={approveSelected}>
          <input type="hidden" name="returnTo" value="/approvals" />
          <Card title={t("canApprove")} actions={<span className="text-xs text-ink-4">{quick.length}</span>}>
            <ul className="-mx-4 -my-1 sm:-mx-[22px]">
              {quick.map((s) => {
                const Icon = s.icon === "money" ? Coins : Clock;
                return (
                  <li key={s.key} className="flex items-center border-t border-line first:border-t-0">
                    <label className="flex min-h-[64px] min-w-0 flex-1 cursor-pointer items-center gap-3 py-3 pl-4 sm:pl-[22px]">
                      <input type="checkbox" name="items" value={s.key} defaultChecked className="h-5 w-5 shrink-0 rounded-md accent-violet" />
                      <Icon size={16} strokeWidth={1.7} className="shrink-0 text-lilac max-sm:hidden" aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-ink">{s.title}</span>
                        {s.meta && <span className="line-clamp-2 block text-[12.5px] text-ink-4 sm:truncate">{s.meta}</span>}
                      </span>
                      {s.amount && <span className="num shrink-0 font-bold text-ink">{s.amount}</span>}
                    </label>
                    <Link
                      href={s.href}
                      aria-label={`${t("open")}: ${s.title}`}
                      className="mr-1.5 grid h-11 w-11 shrink-0 place-items-center rounded-xl text-ink-3 hover:bg-surface-2 hover:text-ink sm:mr-3"
                    >
                      <ChevronRight size={18} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>
          <div className="h-20 sm:hidden" aria-hidden />
          <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 flex items-center gap-3 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur sm:static sm:mt-3 sm:rounded-[18px] sm:border sm:px-[22px] sm:py-4">
            <div className="min-w-0 flex-1 text-xs leading-snug text-ink-3">{td("neverAuto")}</div>
            <SubmitButton className="btn-primary h-11 px-5 text-sm sm:h-9" confirm={td("batchConfirm")} confirmTitle={td("batchConfirmTitle")} confirmLabel={td("approveSelected")}>
              <Check size={16} /> {td("approveSelected")}
            </SubmitButton>
          </div>
        </form>
      )}
    </div>
  );
}
