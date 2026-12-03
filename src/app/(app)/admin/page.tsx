import { getTranslations, getLocale } from "next-intl/server";
import { db } from "@/lib/db";
import { adminNextSteps } from "@/lib/next-steps";
import { lifecycleFor } from "@/lib/lifecycle-data";
import { LIFECYCLE } from "@/lib/lifecycle";
import { dec, formatMoney } from "@/lib/money";
import { Badge, Card, Empty, PageHeader } from "@/components/ui";
import { NextStepRow } from "@/components/ds/next-step";

/** Admin overview: what needs action, the money flow, the pipeline and phase-01 evidence. */
export default async function AdminOverview() {
  const t = await getTranslations("adminDash");
  const td = await getTranslations("ds");
  const locale = await getLocale();
  const kr = (v: unknown) => formatMoney(dec(v as string).toFixed(0), "DKK", locale).replace(/,00/, "");
  const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
  const [steps, members, newMembers, clients, assignments, bases, mutual, awaitingPayment, payoutsReady, clientCounts] = await Promise.all([
    adminNextSteps(),
    db.user.count({ where: { status: "APPROVED", deletedAt: null } }),
    db.user.count({ where: { status: "APPROVED", deletedAt: null, approvedAt: { gte: monthStart } } }),
    db.organization.count({ where: { type: "CLIENT" } }),
    db.assignment.findMany({ where: { status: { not: "CANCELLED" } }, select: { id: true, originatorId: true, clientOrgId: true } }),
    db.invoiceBasis.findMany({ where: { status: { in: ["APPROVED", "INVOICED", "PAID", "SETTLED"] } } }),
    db.match.findMany({ where: { status: "MUTUAL" }, select: { assignmentId: true, consultantUserId: true } }),
    db.invoiceBasis.aggregate({ where: { status: "INVOICED" }, _sum: { clientTotal: true }, _count: true }),
    db.payout.aggregate({ where: { status: "PENDING", invoiceBasis: { status: "PAID" } }, _sum: { amount: true } }),
    db.assignment.groupBy({ by: ["clientOrgId"], where: { clientOrgId: { not: null }, status: { not: "CANCELLED" } }, _count: true }),
  ]);
  const life = await lifecycleFor(assignments.map((a) => a.id));
  const perStage = LIFECYCLE.map((_, i) => [...life.values()].filter((v) => v === i).length);
  const maxStage = Math.max(1, ...perStage);
  const sum = (k: "clientTotal" | "feeAmount" | "referralAmount") => bases.reduce((s, b) => s.add(b[k]), dec(0));
  const paidOut = await db.payout.aggregate({ where: { status: "PAID" }, _sum: { amount: true } });
  const teamPairs = await db.teamMember.findMany({ where: { status: "ACCEPTED" }, select: { assignmentId: true, userId: true } });
  const matchesToWork = mutual.filter((m) => teamPairs.some((tp) => tp.assignmentId === m.assignmentId && tp.userId === m.consultantUserId)).length;
  const repeat = clientCounts.filter((c) => c._count >= 2).length;

  return (
    <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
      <div className="lg:col-span-2">
        <PageHeader
          compact
          title={t("title")}
          keyword={t("keyword")}
          subtitle={t("summary", { members, clients, assignments: assignments.length, date: new Date().toLocaleDateString(locale, { day: "numeric", month: "long" }) })}
        />
      </div>
      <Card title={t("needsAction")} actions={steps.length ? <Badge tone="violet">{steps.length}</Badge> : null}>
        {steps.length === 0 ? (
          <Empty title={t("allClear")}>{t("allClearHint")}</Empty>
        ) : (
          steps.slice(0, 8).map((s, i) => (
            <NextStepRow key={s.key} icon={s.icon} tone={s.tone} title={s.title} meta={s.meta ?? s.amount} href={s.href} action={s.action} primary={i === 0} />
          ))
        )}
      </Card>
      <Card title={t("economy")} actions={<Badge>{t("total")}</Badge>}>
        <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
          {[
            [t("volume"), kr(sum("clientTotal")), "text-ink"],
            [t("fee"), kr(sum("feeAmount")), "text-lilac"],
            [t("referral"), kr(sum("referralAmount")), "text-ice"],
            [t("paidOut"), kr(paidOut._sum.amount ?? 0), "text-ink"],
          ].map(([l, v, c]) => (
            <div key={l} className="card-inset p-3.5">
              <div className="text-xs text-ink-4">{l}</div>
              <div className={`num mt-1 truncate text-base font-extrabold ${c}`}>{v}</div>
            </div>
          ))}
        </div>
        <div className="mt-3">
          <div className="flex items-center justify-between border-t border-line py-3 first:border-t-0">
            <div>
              <div className="font-semibold text-ink">{t("awaitingPayment")}</div>
              <div className="text-[12.5px] text-ink-4">{t("invoices", { n: awaitingPayment._count })}</div>
            </div>
            <span className="num font-bold text-ink">{kr(awaitingPayment._sum.clientTotal ?? 0)}</span>
          </div>
          <div className="flex items-center justify-between border-t border-line py-3">
            <div>
              <div className="font-semibold text-ink">{t("readyForPayout")}</div>
              <div className="text-[12.5px] text-ink-4">{t("readyForPayoutHint")}</div>
            </div>
            <span className="num font-bold text-ink">{kr(payoutsReady._sum.amount ?? 0)}</span>
          </div>
        </div>
        <p className="mt-2 text-xs text-ink-4">{t("disclaimer")}</p>
      </Card>
      <Card className="lg:col-span-2" title={t("pipeline")} actions={<Badge>{t("inTotal", { n: assignments.length })}</Badge>}>
        <div className="mt-2 grid grid-cols-7 items-end gap-2.5">
          {perStage.map((c, i) => (
            <div key={i} className="text-center">
              <div className="num mb-1.5 font-bold text-ink">{c}</div>
              <div
                className="rounded-[10px_10px_4px_4px]"
                style={{
                  height: 20 + (c / maxStage) * 90,
                  background: `linear-gradient(180deg, ${i === 4 ? "#4FE3FF" : "#6E3BFF"}, rgba(110,59,255,.25))`,
                }}
              />
              <div className="mt-2 text-xs text-ink-4">{td(`steps.${LIFECYCLE[i]}`)}</div>
            </div>
          ))}
        </div>
      </Card>
      <Card className="lg:col-span-2" title={t("phaseKpis")}>
        <div className="grid grid-cols-2 gap-y-5 md:grid-cols-4">
          {[
            [t("kpiMembers"), String(members), t("kpiMembersHint", { n: newMembers })],
            [t("kpiOriginated"), t("ofTotal", { n: assignments.filter((a) => a.originatorId).length, total: assignments.length }), t("kpiOriginatedHint")],
            [t("kpiMutual"), String(mutual.length), t("kpiMutualHint", { n: matchesToWork })],
            [t("kpiRepeat"), String(repeat), t("kpiRepeatHint")],
          ].map(([l, v, h], i) => (
            <div key={l} className={i ? "md:border-l md:border-line md:pl-5" : ""}>
              <div className="mb-1.5 text-xs text-ink-4">{l}</div>
              <div className="num text-[26px] font-extrabold tracking-[-0.03em] text-ink">{v}</div>
              <div className="text-xs text-success">{h}</div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
