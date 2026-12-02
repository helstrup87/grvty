import { redirect } from "next/navigation";
import { getTranslations, getLocale } from "next-intl/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { canApproveForClient, loadAssignment } from "@/lib/assignments";
import { formatMoney, formatNumber, dec } from "@/lib/money";
import { Badge, Card, Empty, Notice } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { TimeLogForm } from "@/components/time-log-form";
import { acceptMilestone, decideWeek, deleteTime, markMilestoneDelivered, submitWeek } from "../../../time/actions";

const tones = { DRAFT: "neutral", SUBMITTED: "amber", APPROVED: "green", REJECTED: "pink" } as const;
const mTones = { PLANNED: "neutral", DELIVERED: "amber", ACCEPTED: "green", BILLED: "cyan" } as const;

export default async function AssignmentTimePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const { error } = await searchParams;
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
  return (
    <div className="space-y-6">
      {error && <Notice tone="pink">{t(`errors.${["team", "fixed", "quantity"].includes(error) ? error : "forbidden"}`)}</Notice>}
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
          <div className="space-y-5">
            {[...groups.entries()].map(([key, list]) => {
              const [week] = key.split("|");
              const tm = list[0].teamMember;
              const total = list.reduce((s, e) => s.add(e.quantity), dec(0));
              const hasDraft = list.some((e) => e.status === "DRAFT" || e.status === "REJECTED");
              const hasSubmitted = list.some((e) => e.status === "SUBMITTED");
              return (
                <div key={key} className="rounded-xl border border-line p-4">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-semibold text-ink">
                      {t("weekOf", { date: new Date(week).toLocaleDateString(locale) })} · {tm.user.name ?? tm.user.email} ·{" "}
                      {formatNumber(total, locale)} {tm.rateUnit === "DAY" ? t("days") : t("hours")}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {tm.userId === user.id && hasDraft && (
                        <form action={submitWeek}>
                          <input type="hidden" name="assignmentId" value={id} />
                          <input type="hidden" name="weekStart" value={week} />
                          <input type="hidden" name="returnTo" value={ret} />
                          <SubmitButton className="btn-primary px-3 py-1 text-xs">{t("submitWeek")}</SubmitButton>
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
                            <SubmitButton className="btn-primary px-3 py-1 text-xs">{tc("approve")}</SubmitButton>
                          </form>
                          <form action={decideWeek} className="flex gap-1">
                            <input type="hidden" name="assignmentId" value={id} />
                            <input type="hidden" name="weekStart" value={week} />
                            <input type="hidden" name="teamMemberId" value={tm.id} />
                            <input type="hidden" name="decision" value="REJECT" />
                            <input type="hidden" name="returnTo" value={ret} />
                            <input name="reason" placeholder={t("reason")} className="input max-w-[160px] py-1 text-xs" />
                            <SubmitButton className="btn-ghost px-3 py-1 text-xs">{tc("reject")}</SubmitButton>
                          </form>
                        </>
                      )}
                    </div>
                  </div>
                  <table className="table">
                    <tbody>
                      {list.map((e) => (
                        <tr key={e.id}>
                          <td className="w-32">{e.date.toLocaleDateString(locale)}</td>
                          <td className="w-20">{formatNumber(e.quantity, locale)}</td>
                          <td>{e.description}{e.rejectionReason && <span className="ml-2 text-xs text-pink">({e.rejectionReason})</span>}</td>
                          <td className="w-28"><Badge tone={tones[e.status]}>{t(`status.${e.status}`)}</Badge>{e.invoiceBasisId && <Badge tone="cyan">{t("billed")}</Badge>}</td>
                          <td className="w-10">
                            {tm.userId === user.id && (e.status === "DRAFT" || e.status === "REJECTED") && (
                              <form action={deleteTime}>
                                <input type="hidden" name="id" value={e.id} />
                                <input type="hidden" name="returnTo" value={ret} />
                                <button className="text-xs text-ink-4 hover:text-pink">✕</button>
                              </form>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })}
          </div>
        )}
        <p className="mt-4 text-xs text-ink-4">{t("noAutoApprove")}</p>
      </Card>
    </div>
  );
}
