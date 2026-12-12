import { redirect } from "next/navigation";
import { getTranslations, getLocale } from "next-intl/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { approvedSowVersion, canApproveForClient, loadAssignment } from "@/lib/assignments";
import { monthUsageHours, ongoingTermsOf, remainingHours } from "@/lib/ongoing";
import { OngoingUsage } from "@/components/ongoing-usage";
import { formatMoney, formatNumber, dec } from "@/lib/money";
import { Badge, Card, Empty, Notice, cn } from "@/components/ui";
import { weekLabel } from "@/lib/next-steps";
import { SubmitButton } from "@/components/submit-button";
import { TimeLogForm } from "@/components/time-log-form";
import { acceptMilestone, decideWeek, deleteTime, markMilestoneDelivered, submitWeek } from "../../../time/actions";

const tones = { DRAFT: "neutral", SUBMITTED: "amber", APPROVED: "green", REJECTED: "pink" } as const;
const mTones = { PLANNED: "neutral", DELIVERED: "amber", ACCEPTED: "green", BILLED: "cyan" } as const;
const statusBar = { DRAFT: "bg-line-2", SUBMITTED: "bg-warning", APPROVED: "bg-success", REJECTED: "bg-danger" } as const;
type Status = keyof typeof tones;
/** Ugens samlede status: det, der kræver handling, vinder. */
const weekStatusOf = (list: Status[]): Status =>
  (["REJECTED", "DRAFT", "SUBMITTED"] as const).find((s) => list.includes(s)) ?? "APPROVED";

export default async function AssignmentTimePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; over?: string; full?: string; left?: string }> }) {
  const { id } = await params;
  const { error, over, full, left } = await searchParams;
  const user = await requireUser();
  const { a, access } = await loadAssignment(id, user);
  if (access !== "participant") redirect(`/assignments/${id}`);
  const t = await getTranslations("time");
  const tc = await getTranslations("common");
  const locale = await getLocale();
  const approver = canApproveForClient(user, a);
  const me = a.team.find((m) => m.userId === user.id && m.status === "ACCEPTED");
  const isClientSide = Boolean(a.clientOrgId && user.memberships.some((m) => m.organizationId === a.clientOrgId));
  const entries = await db.timeEntry.findMany({
    where: { assignmentId: id, ...(isClientSide || user.isAdmin || a.originatorId === user.id ? {} : { teamMember: { userId: user.id } }) },
    include: { teamMember: { include: { user: true } } },
    orderBy: [{ weekStart: "desc" }, { date: "asc" }],
  });
  const milestones = await db.milestone.findMany({ where: { assignmentId: id }, orderBy: { sortOrder: "asc" } });
  // Group by week + team member
  const groups = new Map<string, typeof entries>();
  for (const e of entries) {
    const k = `${e.weekStart.toISOString().slice(0, 10)}|${e.teamMemberId}`;
    groups.set(k, [...(groups.get(k) ?? []), e]);
  }
  const ret = `/assignments/${id}/time`;
  const terms = ongoingTermsOf(approvedSowVersion(a));
  const ts = await getTranslations("sow");
  const usage = terms?.capHoursPerMonth ? await monthUsageHours(id, new Date()) : 0;
  const shortDate = (d: Date) =>
    `${d.toLocaleDateString(locale, { weekday: "short", timeZone: "UTC" }).replace(".", "").slice(0, 3)} ${d.getUTCDate()}.`;
  return (
    <div className="space-y-6">
      {error === "frame" ? (
        <Notice tone="pink">{Number(left) > 0 ? t("frameError", { left: formatNumber(Number(left), locale) }) : t("frameUsedUp")}</Notice>
      ) : error ? (
        <Notice tone="pink">{t(`errors.${["team", "fixed", "quantity", "ended"].includes(error) ? error : "forbidden"}`)}</Notice>
      ) : null}
      {over && <Notice tone="amber">{t("overCap")}</Notice>}
      {full && <Notice tone="amber">{t("frameFull")}</Notice>}
      {terms?.capHoursPerMonth && (
        <Card title={terms.hard ? ts("timebank.title") : ts("ongoing.title")}>
          <OngoingUsage
            usage={usage}
            cap={terms.capHoursPerMonth}
            locale={locale}
            hard={terms.hard}
            labels={{
              usage: ts("ongoing.usage"),
              hours: ts("ongoing.hours"),
              over: ts("ongoing.over"),
              left: ts("timebank.left", { n: formatNumber(remainingHours(usage, terms.capHoursPerMonth), locale) }),
              full: ts("timebank.full"),
            }}
          />
          {a.endsAt && <p className="mt-3 text-xs text-ink-3">{t("endsOn", { date: a.endsAt.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) })}</p>}
        </Card>
      )}
      {me && a.status === "ACTIVE" && (
        <Card title={t("logTitle")}>
          <TimeLogForm assignmentId={id} unit={me.rateUnit} returnTo={ret} />
          <p className="mt-2 text-xs text-ink-4">{t("weeklyNote")}</p>
        </Card>
      )}
      {milestones.length > 0 && (
        <Card title={t("milestones")}>
          <ul className="divide-y divide-line text-sm">
            {milestones.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  {m.title} · {formatMoney(m.amount, a.currency, locale)} {m.dueDate && <span className="text-ink-4">· {m.dueDate.toLocaleDateString(locale)}</span>}{" "}
                  <Badge tone={mTones[m.status]}>{t(`milestoneStatus.${m.status}`)}</Badge>
                </span>
                {m.status === "PLANNED" && me && (
                  <form action={markMilestoneDelivered}>
                    <input type="hidden" name="milestoneId" value={m.id} />
                    <SubmitButton className="btn-secondary px-3 py-1 text-xs">{t("markDelivered")}</SubmitButton>
                  </form>
                )}
                {m.status === "DELIVERED" && approver && (
                  <form action={acceptMilestone}>
                    <input type="hidden" name="milestoneId" value={m.id} />
                    <SubmitButton className="btn-primary px-3 py-1 text-xs" confirm={t("confirmAccept")}>{t("acceptMilestone")}</SubmitButton>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card title={t("weeks")}>
        {groups.size === 0 ? (
          <Empty>{t("empty")}</Empty>
        ) : (
          <div className="-mx-4 sm:-mx-[22px]">
            {[...groups.entries()].map(([key, list]) => {
              const [week] = key.split("|");
              const tm = list[0].teamMember;
              const total = list.reduce((s, e) => s.add(e.quantity), dec(0));
              const hasDraft = list.some((e) => e.status === "DRAFT" || e.status === "REJECTED");
              const hasSubmitted = list.some((e) => e.status === "SUBMITTED");
              const weekStatus = weekStatusOf(list.map((e) => e.status));
              const mine = tm.userId === user.id;
              const unit = (n: unknown, short = false) =>
                tm.rateUnit === "DAY" ? (dec(n as string).eq(1) ? t("day") : t("days")) : short ? t("hoursShort") : t("hours");
              return (
                <section key={key} className="border-t border-line first:border-t-0">
                  <header className="flex items-start gap-3 px-4 pb-2 pt-4 sm:px-[22px]">
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-ink">{weekLabel(new Date(`${week}T00:00:00Z`), locale)}</div>
                      <div className="truncate text-[12.5px] text-ink-3">
                        {tm.user.name ?? tm.user.email} · {formatNumber(total, locale)} {unit(total)}
                      </div>
                    </div>
                    <Badge tone={tones[weekStatus]}>{t(`status.${weekStatus}`)}</Badge>
                  </header>
                  <ul>
                    {list.map((e) => (
                      <li key={e.id} className="flex min-h-[52px] items-center gap-3 px-4 py-2 sm:px-[22px]">
                        <i className={cn("h-7 w-1.5 shrink-0 rounded-full", statusBar[e.status])} aria-hidden />
                        <span className="w-14 shrink-0 text-[12.5px] text-ink-3">{shortDate(e.date)}</span>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm text-ink-2">{e.description || "–"}</div>
                          {e.rejectionReason && <div className="text-[12.5px] text-danger">{e.rejectionReason}</div>}
                          {e.invoiceBasisId && <div className="text-[12.5px] text-cyan-ink">{t("billed")}</div>}
                        </div>
                        {e.status !== weekStatus && <Badge tone={tones[e.status]} className="max-sm:hidden">{t(`status.${e.status}`)}</Badge>}
                        <span className="num shrink-0 font-bold text-ink">
                          {formatNumber(e.quantity, locale)} {unit(e.quantity, true)}
                        </span>
                        {mine && (e.status === "DRAFT" || e.status === "REJECTED") ? (
                          <form action={deleteTime}>
                            <input type="hidden" name="id" value={e.id} />
                            <input type="hidden" name="returnTo" value={ret} />
                            <button className="grid h-9 w-9 place-items-center rounded-lg text-ink-4 hover:bg-surface-2 hover:text-danger" aria-label={t("delete")}>
                              ✕
                            </button>
                          </form>
                        ) : (
                          mine && <span className="w-9 shrink-0" />
                        )}
                      </li>
                    ))}
                  </ul>
                  {((mine && hasDraft) || (approver && hasSubmitted)) && (
                    <div className="grid gap-2 px-4 pb-4 pt-2 sm:flex sm:flex-wrap sm:items-start sm:px-[22px]">
                      {mine && hasDraft && (
                        <form action={submitWeek}>
                          <input type="hidden" name="assignmentId" value={id} />
                          <input type="hidden" name="weekStart" value={week} />
                          <input type="hidden" name="returnTo" value={ret} />
                          <SubmitButton className="btn-primary h-11 w-full sm:h-9 sm:w-auto">{t("submitWeek")}</SubmitButton>
                        </form>
                      )}
                      {approver && hasSubmitted && (
                        <>
                          <form action={decideWeek}>
                            <input type="hidden" name="assignmentId" value={id} />
                            <input type="hidden" name="weekStart" value={week} />
                            <input type="hidden" name="teamMemberId" value={tm.id} />
                            <input type="hidden" name="decision" value="APPROVE" />
                            <input type="hidden" name="returnTo" value={ret} />
                            <SubmitButton className="btn-primary h-11 w-full sm:h-9 sm:w-auto">{t("approveWeek")}</SubmitButton>
                          </form>
                          <details className="group sm:flex-1">
                            <summary className="btn-ghost h-11 w-full cursor-pointer list-none justify-center sm:h-9 sm:w-auto group-open:hidden [&::-webkit-details-marker]:hidden">
                              {tc("reject")}
                            </summary>
                            <form action={decideWeek} className="grid gap-2 sm:flex sm:items-center">
                              <input type="hidden" name="assignmentId" value={id} />
                              <input type="hidden" name="weekStart" value={week} />
                              <input type="hidden" name="teamMemberId" value={tm.id} />
                              <input type="hidden" name="decision" value="REJECT" />
                              <input type="hidden" name="returnTo" value={ret} />
                              <input name="reason" required placeholder={t("reasonHint")} aria-label={t("reason")} className="input h-11 sm:h-[38px] sm:max-w-xs" />
                              <SubmitButton className="btn-danger h-11 w-full sm:h-9 sm:w-auto">{t("rejectWeek")}</SubmitButton>
                            </form>
                          </details>
                        </>
                      )}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
        <p className="mt-4 text-xs text-ink-4">{t("noAutoApprove")}</p>
      </Card>
    </div>
  );
}
