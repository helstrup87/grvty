import Link from "next/link";
import { getTranslations, getLocale } from "next-intl/server";
import { Check, Clock, Star } from "lucide-react";
import { flowFor, recentEvents } from "@/lib/assignment-flow";
import { getFeeRate } from "@/lib/settings";
import { reputationFor } from "@/lib/reputation";
import { Badge, Card, Empty } from "@/components/ui";
import { BudgetBar } from "@/components/ds/budget-bar";
import { NextStepRow } from "@/components/ds/next-step";
import { SubmitButton } from "@/components/submit-button";
import { approveSelected } from "@/app/(app)/approvals/actions";

const initials = (n: string) =>
  n
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((x) => x[0]!.toUpperCase())
    .join("");

function Avatar({ name }: { name: string }) {
  return (
    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,#2B1880,#6E3BFF)] text-[12px] font-bold text-white" aria-hidden>
      {initials(name)}
    </span>
  );
}

/** The assignment overview: my next action, budget against time, recent events and the team. */
export async function FlowOverview({ id }: { id: string }) {
  const { a, flow } = await flowFor(id);
  const t = await getTranslations("flow");
  const tn = await getTranslations("next");
  const locale = await getLocale();
  const kr = flow.kr;
  const base = `/assignments/${id}`;
  const [allEvents, fee, reps] = await Promise.all([
    recentEvents(a, 15),
    getFeeRate(),
    Promise.all(a.team.filter((m) => m.status !== "REMOVED").map((m) => reputationFor(m.userId))),
  ]);
  const evKey = (action: string) => `events.${action.replace(/\./g, "_")}`;
  const events = allEvents.filter((e) => t.has(evKey(e.action))).slice(0, 4);
  const team = a.team.filter((m) => m.status !== "REMOVED");
  const weeks = flow.pendingWeeks;
  const names = [...new Set(weeks.map((w) => w.name))];
  const relTime = (d: Date) => {
    const days = Math.floor((Date.now() - d.getTime()) / 86400000);
    const hm = d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Copenhagen" });
    if (days <= 0) return t("today", { time: hm });
    if (days === 1) return t("yesterday");
    return d.toLocaleDateString(locale, { day: "numeric", month: "short" });
  };
  const b = flow.budget;

  return (
    <>
      <div className="grid gap-5 lg:grid-cols-[1.45fr_1fr]">
        <section className="card border-violet/40 bg-[linear-gradient(160deg,rgb(110_59_255/0.16),var(--color-surface)_55%)]">
          <div className="text-[13px] text-lilac">{t("yourNext")}</div>
          {weeks.length > 0 ? (
            <form action={approveSelected}>
              <input type="hidden" name="returnTo" value={base} />
              <h2 className="mt-1.5 text-[22px] font-bold tracking-[-0.02em] text-ink">
                {names.length === 1 ? t("approveWeeksFrom", { n: weeks.length, name: names[0] }) : t("approveWeeks", { n: weeks.length })}
              </h2>
              <ul className="mt-3">
                {weeks.map((w) => (
                  <li key={w.key} className="flex items-center justify-between gap-4 border-t border-line py-3 first:border-t-0">
                    <input type="hidden" name="items" value={w.key} />
                    <span className="text-sm text-ink-2">
                      <b className="font-semibold text-ink">{w.week}</b> · {names.length > 1 && `${w.name} · `}
                      {w.qty} {tn(w.unit === "DAY" ? "days" : "hours")} · {w.waitingDays > 0 ? tn("waitingDays", { n: w.waitingDays }) : tn("submittedToday")}
                    </span>
                    <span className="num text-sm font-semibold text-ink">{kr(w.amount)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
                <SubmitButton
                  confirm={t("approveConfirm", { n: weeks.length, amount: kr(flow.pendingTotal) })}
                  confirmTitle={t("approveConfirmTitle")}
                  confirmLabel={t("approveAll", { n: weeks.length, amount: kr(flow.pendingTotal) })}
                >
                  <Check size={16} /> {t("approveAll", { n: weeks.length, amount: kr(flow.pendingTotal) })}
                </SubmitButton>
                <Link href={`${base}/time`} className="text-sm font-semibold text-ink-2 hover:text-ink">{t("seeDays")}</Link>
                <span className="ml-auto text-xs text-ink-4">{t("feeNote", { pct: fee.mul(100).toString() })}</span>
              </div>
            </form>
          ) : flow.mine.length > 0 ? (
            <div>
              <h2 className="mt-1.5 text-[22px] font-bold tracking-[-0.02em] text-ink">{flow.mine[0].title}</h2>
              {flow.mine[0].meta && <p className="mt-1 text-sm text-ink-3">{flow.mine[0].meta}</p>}
              <Link href={flow.mine[0].href} className="btn-primary mt-4">{flow.mine[0].action}</Link>
              {flow.mine.length > 1 && (
                <div className="mt-4 border-t border-line pt-2">
                  {flow.mine.slice(1, 4).map((s) => (
                    <NextStepRow key={s.key} icon={s.icon} tone={s.tone} title={s.title} meta={s.meta ?? s.amount} href={s.href} action={s.action} />
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div>
              <h2 className="mt-1.5 text-[22px] font-bold tracking-[-0.02em] text-ink">{t("nothingTitle")}</h2>
              <p className="mt-1 max-w-md text-sm text-ink-3">{t(`idle.${a.status}`)}</p>
              {a.status === "ACTIVE" && flow.isTeam && (
                <Link href={`${base}/time`} className="btn-primary mt-4">
                  <Clock size={16} /> {t("logTime")}
                </Link>
              )}
              {a.status === "COMPLETED" && (
                <Link href={`${base}/feedback`} className="btn-secondary mt-4">
                  <Star size={16} /> {t("giveFeedback")}
                </Link>
              )}
            </div>
          )}
        </section>

        <Card title={t("budget")}>
          {b.max ? (
            <>
              <div className="text-xs text-ink-4">{t(b.includesPending ? "consumedInclPending" : "consumed")}</div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="num text-[26px] font-extrabold sm:text-[34px] leading-none tracking-[-0.03em] text-ink">{kr(b.consumed).replace(/\s?kr\.?$/, "")}</span>
                <span className="num text-sm font-semibold text-ink-3">{t("of", { total: kr(b.max) })}</span>
              </div>
              <div className="mt-4">
                <BudgetBar pct={b.budgetPct ?? 0} />
              </div>
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-4">
                <span className="num">
                  {t("pctBudget", { n: Math.round(b.budgetPct ?? 0) })}
                  {b.timePct != null && ` · ${t("pctTime", { n: Math.round(b.timePct) })}`}
                </span>
                {b.pace && <span className={b.pace === "onTrack" ? "text-success" : "text-warning"}>{t(`pace.${b.pace}`)}</span>}
              </div>
            </>
          ) : (
            <p className="text-sm text-ink-3">{t("noBudget")}</p>
          )}
          <dl className="mt-5 grid grid-cols-[96px_1fr] gap-x-4 gap-y-2.5 border-t border-line pt-4 text-sm">
            {a.deliverables.length > 0 && (
              <>
                <dt className="text-ink-4">{t("deliverables")}</dt>
                <dd className="text-ink-2">{a.deliverables.slice(0, 4).join(" · ")}</dd>
              </>
            )}
            {b.endDate && (
              <>
                <dt className="text-ink-4">{t("endDate")}</dt>
                <dd className="text-ink-2">{b.endDate.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" })}</dd>
              </>
            )}
          </dl>
        </Card>
      </div>

      <section className="card grid gap-8 md:grid-cols-2">
        <div>
          <h2 className="mb-3 text-base font-bold">{t("recent")}</h2>
          {events.length === 0 ? (
            <p className="text-sm text-ink-4">{t("noEvents")}</p>
          ) : (
            <ul>
              {events.map((e) => {
                const who = e.actor?.name ?? e.actor?.email ?? "Grvty";
                                return (
                  <li key={e.id} className="flex gap-3.5 border-t border-line py-3 first:border-t-0 first:pt-0">
                    <Avatar name={who} />
                    <div className="min-w-0 text-sm">
                      <div className="text-ink-2">
                        <b className="font-semibold text-ink">{who}</b> {t(evKey(e.action))}
                      </div>
                      <div className="text-xs text-ink-4">{relTime(e.createdAt)}</div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div>
          <h2 className="mb-3 text-base font-bold">{t("team")}</h2>
          {team.length === 0 ? (
            <Empty action={<Link href={`${base}/matches`} className="btn-secondary">{t("seeMatches")}</Link>}>{t("noTeam")}</Empty>
          ) : (
            <ul>
              {team.map((m, i) => {
                const name = m.user.name ?? m.user.email;
                const rep = reps[i];
                return (
                  <li key={m.id} className="flex items-center gap-3.5 border-t border-line py-3 first:border-t-0 first:pt-0">
                    <Avatar name={name} />
                    <div className="min-w-0 flex-1 text-sm">
                      <div className="truncate text-ink-2">
                        <b className="font-semibold text-ink">{name}</b>
                        {m.roleTitle && ` · ${m.roleTitle}`}
                      </div>
                      <div className="num truncate text-xs text-ink-4">
                        {[
                          `${kr(m.rate)}/${t(m.rateUnit === "DAY" ? "dayUnit" : "hourUnit")}`,
                          m.supplierOrg?.name,
                          rep?.avgRating != null ? `★ ${rep.avgRating.toLocaleString(locale, { maximumFractionDigits: 1 })}` : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    </div>
                    <Badge tone={m.status === "ACCEPTED" ? "green" : "amber"}>{t(`member.${m.status}`)}</Badge>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
