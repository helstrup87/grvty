import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ChevronDown } from "lucide-react";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { requireUser } from "@/lib/session";
import { canManage, loadAssignment } from "@/lib/assignments";
import { byScore, clientGroup, CLIENT_GROUPS, matchConsultantInclude, requiresStagedDisclosure } from "@/lib/matching";
import { needDayRate, needPerWeek, type MatchNeed } from "@/lib/match-fit";
import { formatMoney } from "@/lib/money";
import { Empty, Notice } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { ClientMatchCard } from "@/components/match-card";
import { runAssignmentMatching, undoDecline } from "../../match-actions";

export default async function MatchesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ran?: string; error?: string; published?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser();
  const { a, access } = await loadAssignment(id, user);
  if (access !== "participant") redirect(`/assignments/${id}`);
  const t = await getTranslations("matches");
  const tc = await getTranslations("common");
  const locale = await getLocale();
  const manage = canManage(user, a);
  const matches = await db.match.findMany({ where: { assignmentId: id }, include: matchConsultantInclude() });
  matches.sort(byScore);
  const need: MatchNeed = a;
  const confidential = a.visibility === "CONFIDENTIAL";
  const declined = matches.filter((m) => m.status === "DECLINED" && m.declinedBy !== "CONSULTANT");
  const lastRun = matches.filter((m) => m.source === "AI").reduce<Date | null>((d, m) => (!d || m.createdAt > d ? m.createdAt : d), null);
  const canRun = manage && a.status !== "DRAFT" && a.status !== "COMPLETED" && a.status !== "CANCELLED";

  const perWeek = needPerWeek(need);
  const dayRate = needDayRate(need);
  const money = (v: number) => formatMoney(v, a.currency, locale).replace(/,00(?=\D*$)/, "");
  const date = (d: Date) => d.toLocaleDateString(locale, { day: "numeric", month: "short", timeZone: "UTC" });
  const seeking = [
    perWeek && t("seekingPerWeek", { n: perWeek }),
    a.startDate && t("seekingFrom", { date: date(a.startDate) }),
    dayRate && t("seekingBudget", { amount: money(dayRate.max) }),
  ].filter(Boolean);

  return (
    <div className="space-y-5">
      {sp.published && <Notice tone="cyan">{t("published")}</Notice>}
      {sp.ran && <Notice tone="cyan">{t("ran", { count: Number(sp.ran) })}</Notice>}
      {sp.error && <Notice tone="pink">{sp.error === "ai" ? t("aiError") : tc("forbidden")}</Notice>}
      {a.status === "DRAFT" && <Notice>{t("publishFirst")}</Notice>}
      {!env.aiEnabled && <Notice tone="amber">{t("fallback")}</Notice>}

      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface px-4 py-3 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-ink-4">{t("seeking")}</div>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {a.capabilities.slice(0, 8).map((c) => (
              <span key={c} className="whitespace-nowrap rounded-full border border-line-2 px-2.5 py-0.5 text-[12px] text-ink-2">{c}</span>
            ))}
            {seeking.map((s) => (
              <span key={s as string} className="whitespace-nowrap rounded-full bg-surface-2 px-2.5 py-0.5 text-[12px] text-ink-3">{s}</span>
            ))}
          </div>
        </div>
        <div className="flex flex-none items-center justify-between gap-3">
          {lastRun && <span className="text-[12px] text-ink-4">{t("lastRun", { date: date(lastRun) })}</span>}
          {canRun && (
            <form action={runAssignmentMatching}>
              <input type="hidden" name="id" value={id} />
              <SubmitButton className="btn-secondary h-9" pendingLabel={t("running")}>{matches.length ? t("findMore") : t("run")}</SubmitButton>
            </form>
          )}
        </div>
      </div>

      {matches.every((m) => m.status === "DECLINED") && <Empty>{t("empty")}</Empty>}

      {CLIENT_GROUPS.map((g) => {
        const list = matches.filter((m) => clientGroup(m.status) === g);
        if (!list.length) return null;
        return (
          <section key={g} aria-labelledby={`g-${g}`}>
            <h2 id={`g-${g}`} className="flex items-baseline gap-2 text-[15px] font-bold text-ink">
              {t(`groups.${g}`)} <span className="text-[13px] font-semibold text-ink-4">{list.length}</span>
            </h2>
            <p className="mb-2.5 text-[12.5px] text-ink-4">{t(`groups.${g}Hint`)}</p>
            <div className="grid gap-3">
              {list.map((m) => (
                <ClientMatchCard key={m.id} match={m} need={need} currency={a.currency} confidential={confidential} canAct={manage} teamLink={`/assignments/${id}/team`} />
              ))}
            </div>
          </section>
        );
      })}

      {declined.length > 0 && (
        <details className="group rounded-2xl border border-line bg-surface px-4 py-3">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-[14px] font-semibold text-ink-2 [&::-webkit-details-marker]:hidden">
            {t("groups.declined", { count: declined.length })}
            <ChevronDown size={15} className="transition group-open:rotate-180" aria-hidden />
          </summary>
          <p className="mt-1 text-[12.5px] text-ink-4">{t("groups.declinedHint")}</p>
          <ul className="mt-2 divide-y divide-line">
            {declined.map((m) => {
              const p = m.consultant.profile;
              const revealed = !requiresStagedDisclosure({ confidential, profileVisibility: p?.visibility }) || Boolean(m.identityRevealedAt);
              return (
                <li key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-[13px]">
                  <span className="font-semibold text-ink">{revealed ? (m.consultant.name ?? m.consultant.email) : p?.anonymousAlias}</span>
                  <span className="text-ink-4">{p?.headline}</span>
                  {m.declineReason && <span className="text-ink-4">· {t("declinedReason", { reason: t(`clientReasons.${m.declineReason}`) })}</span>}
                  {manage && m.declinedBy === "CLIENT" && (
                    <form action={undoDecline} className="ml-auto">
                      <input type="hidden" name="matchId" value={m.id} />
                      <SubmitButton className="btn-ghost h-8">{t("undo")}</SubmitButton>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        </details>
      )}

      <p className="text-xs text-ink-4">{t("noCommitment")}</p>
    </div>
  );
}
