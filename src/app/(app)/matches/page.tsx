import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import type { Match } from "@prisma/client";
import { ArrowRight, Lock, Sparkles } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { byScore, requiresStagedDisclosure } from "@/lib/matching";
import { CONSULTANT_DECLINE_REASONS, matchFit, needDayRate, needPerWeek, type MatchNeed } from "@/lib/match-fit";
import { cvStrength } from "@/lib/cv";
import { formatMoney } from "@/lib/money";
import { cn, Empty, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { ScoreRing } from "@/components/ds/score-ring";
import { ReasonChips } from "@/components/match-card";
import { WeekFit } from "@/components/match/fit";
import { acceptNda, consultantRespond, undoDecline } from "../assignments/match-actions";

const TABS = ["new", "waiting", "mutual", "declined"] as const;
type Tab = (typeof TABS)[number];
function tabOf(m: Match): Tab | null {
  if (m.status === "SUGGESTED" || m.status === "CLIENT_INTERESTED") return "new";
  if (m.status === "CONSULTANT_INTERESTED") return "waiting";
  if (m.status === "MUTUAL") return "mutual";
  return m.declinedBy === "CONSULTANT" ? "declined" : null;
}

export default async function MyMatchesPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const sp = await searchParams;
  const user = await requireUser();
  const t = await getTranslations("matches");
  const to = await getTranslations("onboarding");
  const tp = await getTranslations("profile");
  const locale = await getLocale();
  const [all, profile] = await Promise.all([
    db.match.findMany({
      where: { consultantUserId: user.id },
      include: { assignment: { include: { clientOrg: true } }, search: { include: { owner: true, organization: true } } },
    }),
    db.consultantProfile.findUnique({
      where: { userId: user.id },
      include: { experiences: true, calendarExceptions: { where: { date: { gte: new Date(Date.now() - 7 * 86400000) } } } },
    }),
  ]);
  all.sort(byScore);
  const counts = Object.fromEntries(TABS.map((k) => [k, all.filter((m) => tabOf(m) === k).length])) as Record<Tab, number>;
  const tab: Tab = TABS.includes(sp.tab as Tab) ? (sp.tab as Tab) : counts.new || !counts.waiting ? "new" : "waiting";
  const list = all.filter((m) => tabOf(m) === tab);
  const strength = profile ? cvStrength(profile, profile.experiences) : null;
  const date = (d: Date, year = false) => d.toLocaleDateString(locale, { day: "numeric", month: "short", ...(year && { year: "numeric" }), timeZone: "UTC" });
  const back = `/matches?tab=${tab}`;

  return (
    <div>
      <PageHeader title={t("myTitle")} subtitle={t("mySubtitle")} />
      <nav className="mb-5 flex gap-1 overflow-x-auto border-b border-line" aria-label={t("myTitle")}>
        {TABS.map((k) => (
          <Link
            key={k}
            href={`/matches?tab=${k}`}
            aria-current={k === tab ? "page" : undefined}
            className={cn(
              "-mb-px flex h-10 flex-none items-center gap-1.5 border-b-2 px-3 text-[13.5px] font-semibold",
              k === tab ? "border-violet text-ink" : "border-transparent text-ink-3 hover:text-ink",
            )}
          >
            {t(`tabs.${k}`)}
            {counts[k] > 0 && <span className={cn("rounded-full px-1.5 text-[11px]", k === "new" ? "bg-cyan text-space" : "bg-surface-3 text-ink-3")}>{counts[k]}</span>}
          </Link>
        ))}
      </nav>

      <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
        <div className="grid content-start gap-4">
          {list.length === 0 ? (
            <Empty>{all.length === 0 ? t("myEmpty") : t(`tabEmpty.${tab}`)}</Empty>
          ) : (
            list.map((m) => {
              const a = m.assignment;
              const confidential = Boolean(m.search) || a?.visibility === "CONFIDENTIAL";
              const staged = requiresStagedDisclosure({ confidential, profileVisibility: profile?.visibility });
              const revealed = !staged || Boolean(m.identityRevealedAt);
              const title = a ? a.title : revealed ? m.search!.title : t("confidentialSearch");
              const who = a
                ? revealed || !confidential ? (a.clientOrg?.name ?? a.clientContactName ?? "") : ""
                : revealed ? (m.search!.organization?.name ?? m.search!.owner.name ?? "") : "";
              const need: MatchNeed = a ?? { capabilities: m.search!.capabilities };
              const fit = profile ? matchFit(need, profile, profile.calendarExceptions) : null;
              const currency = a?.currency ?? profile?.currency ?? "DKK";
              const money = (v: number) => formatMoney(v, currency, locale).replace(/,00(?=\D*$)/, "");
              const perWeek = needPerWeek(need);
              const dayRate = needDayRate(need);
              const rateLevel = fit?.rate.level;
              const facts = a
                ? [
                    { k: "time", v: perWeek ? t("factPerWeek", { n: perWeek }) : t("factUnknown") },
                    { k: "duration", v: a.durationWeeks ? t("factWeeks", { n: a.durationWeeks }) : t("factUnknown") },
                    { k: "start", v: a.startDate ? date(a.startDate, true) : t("factNow") },
                    { k: "place", v: a.location ? tp(`locations.${a.location}`) : t("factUnknown") },
                    {
                      k: "budget",
                      v: dayRate ? t("factPerDay", { amount: (dayRate.min ? `${money(dayRate.min)}–` : "") + money(dayRate.max) }) : t("factUnknown"),
                      sub: dayRate && profile?.dayRate ? t("factYourRate", { rate: money(Number(profile.dayRate)) }) : null,
                      tone: dayRate && rateLevel ? { ok: "text-success", mid: "text-warning", no: "text-danger" }[rateLevel] : "",
                    },
                  ]
                : [];
              const idField = m.assignmentId ? <input type="hidden" name="assignmentId" value={m.assignmentId} /> : <input type="hidden" name="matchId" value={m.id} />;
              return (
                <article key={m.id} className={cn("rounded-2xl border bg-surface px-[18px] py-4", m.status === "CLIENT_INTERESTED" ? "border-cyan/45" : "border-line-2")}>
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-[16px] font-semibold leading-snug text-ink">
                        {a ? <Link href={`/assignments/${m.assignmentId}`} className="hover:underline">{title}</Link> : title}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12.5px] text-ink-3">
                        {who && <span>{who}</span>}
                        {confidential && !revealed && <span className="inline-flex items-center gap-1 text-pink"><Lock size={11} aria-hidden /> {t("confidentialSearch")}</span>}
                        <span className="inline-flex items-center gap-1.5">
                          <i className={cn("h-2 w-2 rounded-full", m.status === "CLIENT_INTERESTED" || m.status === "MUTUAL" ? "bg-cyan" : "bg-ink-4")} aria-hidden />
                          {t(`consultantStatus.${m.status}`)}
                        </span>
                      </div>
                    </div>
                    {m.score != null && <ScoreRing score={m.score} size={42} />}
                  </div>

                  {facts.length > 0 && (
                    <dl className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                      {facts.map((f) => (
                        <div key={f.k} className="rounded-[10px] border border-line bg-space px-2.5 py-2">
                          <dt className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-ink-4">{t(`facts.${f.k}`)}</dt>
                          <dd className={cn("text-[13px] font-semibold text-ink", f.tone)}>{f.v}</dd>
                          {f.sub && <dd className="text-[11px] text-ink-4">{f.sub}</dd>}
                        </div>
                      ))}
                    </dl>
                  )}
                  {m.search && <p className="mt-3 text-[13.5px] text-ink-2">{m.search.publicSummary}</p>}
                  {fit && a && <WeekFit fit={fit} own />}
                  {m.rationale && (
                    <div className="mt-3 rounded-xl border border-violet/30 bg-violet/[0.08] px-3 py-2.5 text-[13px] text-ink-2">
                      <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-lilac"><Sparkles size={12} aria-hidden /> {t("whyYou")}</div>
                      {m.rationale}
                    </div>
                  )}
                  {m.status === "DECLINED" && m.declineReason && (
                    <p className="mt-3 text-[12.5px] text-ink-4">{t("declinedReason", { reason: t(`consultantReasons.${m.declineReason}`) })}</p>
                  )}

                  <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                    {tab === "new" && (
                      <form action={consultantRespond}>
                        {idField}
                        <input type="hidden" name="response" value="INTERESTED" />
                        <input type="hidden" name="back" value={back} />
                        <SubmitButton className="btn-primary h-9">{t("interested")}</SubmitButton>
                      </form>
                    )}
                    {m.status === "MUTUAL" && staged && !m.identityRevealedAt && (
                      m.ndaConsultantAcceptedAt ? (
                        <span className="text-xs text-ink-3">{t("waitingNdaOther")}</span>
                      ) : (
                        <form action={acceptNda}>
                          <input type="hidden" name="matchId" value={m.id} />
                          <SubmitButton className="btn-primary h-9" confirm={t("ndaConfirm")}>{t("acceptNda")}</SubmitButton>
                        </form>
                      )
                    )}
                    {m.status === "MUTUAL" && revealed && <Link href="/messages" className="btn-secondary h-9">{t("message")}</Link>}
                    {tab === "declined" && (
                      <form action={undoDecline}>
                        <input type="hidden" name="matchId" value={m.id} />
                        <SubmitButton className="btn-secondary h-9">{t("undo")}</SubmitButton>
                      </form>
                    )}
                    {a && (
                      <Link href={`/assignments/${m.assignmentId}`} className="ml-auto inline-flex items-center gap-1 text-[12.5px] font-semibold text-lilac hover:text-ink">
                        {t("seeAssignment")} <ArrowRight size={13} aria-hidden />
                      </Link>
                    )}
                    {tab === "new" && (
                      <details className="group w-full [&:not([open])]:w-auto [&:not([open])]:order-1">
                        <summary className="btn-ghost h-9 cursor-pointer list-none group-open:hidden [&::-webkit-details-marker]:hidden">{t("notNow")}</summary>
                        <form action={consultantRespond} className="rounded-xl border border-line-2 bg-surface-2 p-3 text-[12.5px] text-ink-2">
                          {idField}
                          <input type="hidden" name="response" value="DECLINE" />
                          <input type="hidden" name="back" value={back} />
                          {t("declineWhyConsultant")}
                          <ReasonChips name="reason" label={t("declineWhyConsultant")} reasons={CONSULTANT_DECLINE_REASONS.map((r) => ({ value: r, label: t(`consultantReasons.${r}`) }))} />
                          <div className="mt-2.5">
                            <SubmitButton className="btn-secondary h-9">{t("declineConfirmConsultant")}</SubmitButton>
                          </div>
                        </form>
                      </details>
                    )}
                  </div>
                </article>
              );
            })
          )}
          <p className="text-xs text-ink-4">{t("noCommitment")}</p>
        </div>

        <aside className="grid content-start gap-3">
          {strength && (
            <div className="rounded-2xl border border-line bg-surface p-4">
              <h2 className="text-[14px] font-bold text-ink">{t("tips.improve")}</h2>
              <p className="mt-1 text-[12.5px] text-ink-3">
                {strength.next ? t("tips.improveText", { score: strength.score, total: strength.total, next: to(`strength.next.${strength.next}`) }) : t("tips.improveDone")}
              </p>
              {strength.next && <Link href="/onboarding" className="btn-secondary mt-3 h-8">{t("tips.openCv")}</Link>}
            </div>
          )}
          {profile && (
            <div className="rounded-2xl border border-line bg-surface p-4">
              <h2 className="text-[14px] font-bold text-ink">{t("tips.week")}</h2>
              <p className="mt-1 text-[12.5px] text-ink-3">
                {profile.calendarConfirmedAt ? t("tips.weekConfirmed", { date: date(profile.calendarConfirmedAt) }) : t("tips.weekMissing")}
              </p>
              {!profile.calendarConfirmedAt && <Link href="/dashboard" className="btn-secondary mt-3 h-8">{t("tips.openCalendar")}</Link>}
            </div>
          )}
          {counts.waiting > 0 && tab !== "waiting" && (
            <Link href="/matches?tab=waiting" className="rounded-2xl border border-line bg-surface p-4 text-[12.5px] text-ink-3 hover:border-line-2">
              {t("tips.waiting", { count: counts.waiting })}
            </Link>
          )}
        </aside>
      </div>
    </div>
  );
}
