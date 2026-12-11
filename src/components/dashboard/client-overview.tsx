import Link from "next/link";
import { getTranslations, getLocale } from "next-intl/server";
import { ArrowRight, Check } from "lucide-react";
import { db } from "@/lib/db";
import type { CurrentUser } from "@/lib/session";
import { clientNextSteps } from "@/lib/next-steps";
import { lifecycleFor } from "@/lib/lifecycle-data";
import { dec, formatMoney } from "@/lib/money";
import { Badge, Card, Celebrate, Empty, PageHeader } from "@/components/ui";
import { BudgetBar } from "@/components/ds/budget-bar";
import { ScoreRing } from "@/components/ds/score-ring";
import { SubmitButton } from "@/components/submit-button";
import { approveSelected } from "@/app/(app)/approvals/actions";
import { AssignmentCard } from "./assignment-card";
import { greeting } from "./greeting";

/** Consumed value of an assignment: approved time at agreed rates + accepted/billed milestones. */
export async function consumedFor(ids: string[]) {
  const [time, milestones] = await Promise.all([
    db.timeEntry.findMany({ where: { assignmentId: { in: ids }, status: "APPROVED" }, include: { teamMember: true } }),
    db.milestone.findMany({ where: { assignmentId: { in: ids }, status: { in: ["ACCEPTED", "BILLED"] } } }),
  ]);
  const out = new Map<string, ReturnType<typeof dec>>();
  for (const e of time) out.set(e.assignmentId, (out.get(e.assignmentId) ?? dec(0)).add(e.quantity.mul(e.teamMember.rate)));
  for (const m of milestones) out.set(m.assignmentId, (out.get(m.assignmentId) ?? dec(0)).add(m.amount));
  return out;
}

export async function ClientOverview({ user, approved }: { user: CurrentUser; approved?: number }) {
  const t = await getTranslations("dash");
  const locale = await getLocale();
  const kr = (v: unknown) => formatMoney(dec(v as string).toFixed(0), "DKK", locale).replace(/,00/, "");
  const orgs = user.memberships.filter((m) => m.organization.type === "CLIENT");
  const orgIds = orgs.map((m) => m.organizationId);
  const yearStart = new Date(Date.UTC(new Date().getUTCFullYear(), 0, 1));
  const [steps, assignments, invoiced, working] = await Promise.all([
    clientNextSteps(user),
    db.assignment.findMany({
      where: { clientOrgId: { in: orgIds }, status: { notIn: ["COMPLETED", "CANCELLED"] } },
      include: {
        team: { where: { status: { not: "REMOVED" } }, include: { user: true } },
        matches: { where: { status: { not: "DECLINED" } }, orderBy: { score: "desc" }, take: 3 },
      },
      orderBy: { updatedAt: "desc" },
      take: 6,
    }),
    db.invoiceBasis.aggregate({
      where: { assignment: { clientOrgId: { in: orgIds } }, status: { in: ["APPROVED", "INVOICED", "PAID", "SETTLED"] }, createdAt: { gte: yearStart } },
      _sum: { clientTotal: true },
    }),
    db.teamMember.count({ where: { status: "ACCEPTED", assignment: { clientOrgId: { in: orgIds }, status: "ACTIVE" } } }),
  ]);
  const [life, consumed] = await Promise.all([lifecycleFor(assignments.map((a) => a.id)), consumedFor(assignments.map((a) => a.id))]);
  const approvals = steps.filter((s) => s.icon !== "match" && s.icon !== "nda");
  const candidates = steps.filter((s) => s.icon === "match" || s.icon === "nda");
  const selectable = (key: string) => key.startsWith("time:") || key.startsWith("basis:");
  const first = (user.name ?? user.email).split(/[\s@]/)[0];
  const main = assignments.find((a) => a.status === "ACTIVE" && a.budgetMax);

  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-5 lg:grid-cols-[1.5fr_1fr]">
      <div className="lg:col-span-2">
        <PageHeader
          compact
          title={`${await greeting(first)}.`}
          keyword={approvals.length ? t("approvalsWaiting", { n: approvals.length }) : t("allDone")}
          subtitle={t("clientSummary", { org: orgs.map((o) => o.organization.name).join(", "), active: assignments.filter((a) => a.status === "ACTIVE").length, working })}
        />
        {approved ? <Celebrate title={t("approvedN", { n: approved })}>{t("approvedHint")}</Celebrate> : null}
      </div>

      <Card title={t("toApprove")}>
        {approvals.length === 0 ? (
          <Empty compact title={t("nothingToApprove")}>{t("nothingToApproveHint")}</Empty>
        ) : (
          <form action={approveSelected}>
            <input type="hidden" name="returnTo" value="/dashboard" />
            {approvals.map((s) => (
              <div key={s.key} className="grid grid-cols-[22px_1fr_auto] items-center gap-3.5 border-t border-line py-3.5 first:border-t-0 sm:grid-cols-[22px_1fr_auto_auto]">
                {selectable(s.key) ? (
                  <input type="checkbox" name="items" value={s.key} defaultChecked className="peer h-[18px] w-[18px] rounded-md accent-violet" aria-label={s.title} />
                ) : (
                  <span className="h-[18px] w-[18px] rounded-md border border-line-2" title={t("readFirst")} />
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                    {s.title}
                    {!selectable(s.key) && <Badge tone="amber">{t("readFirst")}</Badge>}
                  </div>
                  {s.meta && <div className="mt-0.5 truncate text-[12.5px] text-ink-4">{s.meta}</div>}
                </div>
                {s.amount ? <span className="num hidden font-bold text-ink sm:block">{s.amount}</span> : <span className="hidden sm:block" />}
                <Link href={s.href} className="btn-secondary h-8 px-3 text-xs">
                  {t("open")}
                </Link>
              </div>
            ))}
            {approvals.some((s) => selectable(s.key)) && (
              <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-line pt-4">
                <SubmitButton confirm={t("batchConfirm")} confirmTitle={t("batchConfirmTitle")} confirmLabel={t("approveSelected")}>
                  <Check size={16} /> {t("approveSelected")}
                </SubmitButton>
                <span className="text-xs text-ink-4">{t("neverAuto")}</span>
              </div>
            )}
          </form>
        )}
      </Card>

      <Card title={t("spend")} actions={<Badge>{new Date().getFullYear()}</Badge>}>
        <div className="mb-1.5 text-xs text-ink-4">{t("invoicedThisYear")}</div>
        <div className="num text-2xl font-extrabold sm:text-[30px] leading-none tracking-[-0.03em] text-ink">{kr(invoiced._sum.clientTotal ?? 0)}</div>
        {main && (
          <div className="mt-5">
            <div className="mb-2 text-xs text-ink-4">{t("budgetUsed", { title: main.title })}</div>
            <BudgetBar pct={dec(consumed.get(main.id) ?? 0).div(main.budgetMax!).mul(100).toNumber()} />
            <div className="mt-2 flex text-[11.5px] text-ink-4">
              <span className="num">{t("ofBudget", { used: kr(consumed.get(main.id) ?? 0), total: kr(main.budgetMax) })}</span>
            </div>
          </div>
        )}
        <p className="mt-5 border-t border-line pt-4 text-[12.5px] text-ink-3">{t("feePromise")}</p>
        {candidates.length > 0 && (
          <div className="mt-4 border-t border-line pt-4">
            <div className="mb-2 text-xs text-ink-4">{t("candidates")}</div>
            {candidates.map((c) => (
              <Link key={c.key} href={c.href} className="flex items-center gap-3 py-1.5 text-sm hover:text-ink">
                {c.score != null && <ScoreRing score={c.score} size={30} />}
                <span className="truncate">{c.title} · <span className="text-ink-4">{c.meta}</span></span>
              </Link>
            ))}
          </div>
        )}
      </Card>

      <Card
        className="lg:col-span-2"
        title={t("assignments")}
        actions={
          <Link href="/assignments" className="btn-ghost h-7 px-2.5">
            {t("allAssignments")} <ArrowRight size={15} />
          </Link>
        }
      >
        {assignments.length === 0 ? (
          <Empty title={t("noClientAssignments")} action={<Link href="/assignments/new" className="btn-primary">{t("newAssignment")}</Link>}>
            {t("noClientAssignmentsHint")}
          </Empty>
        ) : (
          <div className="grid gap-3.5 md:grid-cols-2">
            {assignments.map((a) => {
              const next = steps.find((s) => s.assignmentId === a.id);
              const used = consumed.get(a.id);
              return (
                <AssignmentCard
                  key={a.id}
                  href={`/assignments/${a.id}`}
                  title={a.title}
                  who={a.team.length ? a.team.map((m) => m.user.name ?? m.user.email).join(", ") : t("noTeamYet")}
                  status={<Badge tone={a.status === "ACTIVE" ? "green" : a.status === "OPEN" ? "cyan" : "amber"}>{t(`status.${a.status}`)}</Badge>}
                  next={next ? t("next", { action: next.title }) : null}
                  index={life.get(a.id) ?? 0}
                >
                  {a.status === "ACTIVE" && a.budgetMax && (
                    <div className="mt-3">
                      <BudgetBar pct={dec(used ?? 0).div(a.budgetMax).mul(100).toNumber()} height={6} />
                    </div>
                  )}
                  {a.status !== "ACTIVE" && a.matches.length > 0 && (
                    <div className="mt-3 flex">
                      {a.matches.map((m) => (
                        <span key={m.id} className="-mr-1.5 rounded-full shadow-[0_0_0_3px_var(--color-surface-2)]">
                          <ScoreRing score={m.score ?? 0} size={34} />
                        </span>
                      ))}
                    </div>
                  )}
                </AssignmentCard>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
