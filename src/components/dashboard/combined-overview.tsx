import Link from "next/link";
import { getTranslations, getLocale } from "next-intl/server";
import { ArrowRight, ChevronRight, UserRound, Building2 } from "lucide-react";
import { db } from "@/lib/db";
import type { CurrentUser } from "@/lib/session";
import { clientNextSteps, consultantNextSteps, type NextStep } from "@/lib/next-steps";
import { lifecycleFor } from "@/lib/lifecycle-data";
import { dec, formatMoney } from "@/lib/money";
import { Badge, Card, Celebrate, Empty, PageHeader, cn } from "@/components/ui";
import { NextStepRow } from "@/components/ds/next-step";
import { BudgetBar } from "@/components/ds/budget-bar";
import { RoleTag } from "@/components/ds/role-tag";
import { AssignmentCard } from "./assignment-card";
import { consumedFor } from "./client-overview";
import { greeting } from "./greeting";

export type OverviewView = "all" | "buy" | "sell";

/**
 * Samlet overblik for en konto, der både køber og sælger: én kø med Næste skridt,
 * hvor hver række viser hvilken side den hører til, opgaver med filter og penge i to halvdele.
 */
export async function CombinedOverview({ user, view, approved }: { user: CurrentUser; view: OverviewView; approved?: number }) {
  const t = await getTranslations("dash");
  const tb = await getTranslations("dash.both");
  const to = await getTranslations("org");
  const locale = await getLocale();
  const kr = (v: unknown) => formatMoney(dec(v as string).toFixed(0), "DKK", locale).replace(/,00/, "");
  const orgs = user.memberships.filter((m) => m.organization.type === "CLIENT");
  const orgIds = orgs.map((m) => m.organizationId);
  const yearStart = new Date(Date.UTC(new Date().getUTCFullYear(), 0, 1));

  const [sellSteps, buySteps, team, bought, payouts, invoiced] = await Promise.all([
    consultantNextSteps(user),
    clientNextSteps(user),
    db.teamMember.findMany({
      where: { userId: user.id, status: { not: "REMOVED" }, assignment: { status: { in: ["ACTIVE", "CONTRACTING", "OPEN"] } } },
      include: { assignment: { include: { clientOrg: true } } },
      orderBy: { createdAt: "asc" },
    }),
    db.assignment.findMany({
      where: { clientOrgId: { in: orgIds }, status: { notIn: ["COMPLETED", "CANCELLED"] } },
      include: { team: { where: { status: { not: "REMOVED" } }, include: { user: true } } },
      orderBy: { updatedAt: "desc" },
      take: 6,
    }),
    db.payout.findMany({ where: { recipientUserId: user.id, OR: [{ status: "PENDING" }, { createdAt: { gte: yearStart } }] } }),
    db.invoiceBasis.aggregate({
      where: { assignment: { clientOrgId: { in: orgIds } }, status: { in: ["APPROVED", "INVOICED", "PAID", "SETTLED"] }, createdAt: { gte: yearStart } },
      _sum: { clientTotal: true },
    }),
  ]);

  type Tagged = NextStep & { role: "buy" | "sell" };
  // Køberens godkendelser først: de holder andres betaling tilbage.
  const steps: Tagged[] = [
    ...buySteps.map((s) => ({ ...s, role: "buy" as const })),
    ...sellSteps.filter((s) => s.key !== "profile").map((s) => ({ ...s, role: "sell" as const })),
  ];
  const ids = [...new Set([...team.map((x) => x.assignmentId), ...bought.map((a) => a.id)])];
  const [life, consumed] = await Promise.all([lifecycleFor(ids), consumedFor(bought.map((a) => a.id))]);

  const pending = payouts.filter((p) => p.status === "PENDING").reduce((s, p) => s.add(p.amount), dec(0));
  const paidYear = payouts.filter((p) => p.status === "PAID" && p.createdAt >= yearStart).reduce((s, p) => s.add(p.amount), dec(0));
  const main = bought.find((a) => a.status === "ACTIVE" && a.budgetMax);
  const first = (user.name ?? user.email).split(/[\s@]/)[0];
  const tag = (role: "buy" | "sell") => <RoleTag role={role}>{tb(role)}</RoleTag>;

  const cards = [
    ...team.map((x) => ({ role: "sell" as const, id: x.assignmentId, title: x.assignment.title, status: x.assignment.status, who: `${x.assignment.clientOrg?.name ?? "–"} · ${x.assignment.reference}` })),
    ...bought.map((a) => ({
      role: "buy" as const,
      id: a.id,
      title: a.title,
      status: a.status,
      who: a.team.length ? a.team.map((m) => m.user.name ?? m.user.email).join(", ") : t("noTeamYet"),
      budget: a.status === "ACTIVE" && a.budgetMax ? dec(consumed.get(a.id) ?? 0).div(a.budgetMax).mul(100).toNumber() : null,
    })),
  ].filter((c) => view === "all" || c.role === view);

  const views: { key: OverviewView; label: string }[] = [
    { key: "all", label: tb("all") },
    { key: "buy", label: tb("viewBuy") },
    { key: "sell", label: tb("viewSell") },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-5 lg:grid-cols-[1.5fr_1fr]">
      <div className="lg:col-span-2">
        <PageHeader
          compact
          title={`${await greeting(first)}.`}
          keyword={steps.length ? t("waitingThings", { n: steps.length }) : t("allDone")}
          subtitle={tb("summary", { sell: team.length, buy: bought.length })}
        />
        {approved ? <Celebrate title={t("approvedN", { n: approved })}>{t("approvedHint")}</Celebrate> : null}
      </div>

      <Card title={t("nextSteps")} actions={steps.length ? <Badge tone="violet">{t("needsAction", { n: steps.length })}</Badge> : null}>
        {steps.length === 0 ? (
          <Empty compact title={t("nothingWaiting")}>{t("nothingWaitingHint")}</Empty>
        ) : (
          steps.map((s, i) => (
            <NextStepRow
              key={`${s.role}:${s.key}`}
              icon={s.icon}
              tone={s.tone}
              title={s.title}
              meta={[s.meta, s.amount].filter(Boolean).join(" · ") || undefined}
              href={s.href}
              action={s.action}
              primary={i === 0}
              extra={tag(s.role)}
            />
          ))
        )}
      </Card>

      <div className="flex flex-col gap-3 sm:gap-5">
        <Card title={t("money")} actions={<Badge>{new Date().getFullYear()}</Badge>}>
          <div className="grid grid-cols-2 gap-4">
            <Link href="/billing" className="min-w-0">
              <div className="mb-2 flex flex-col items-start gap-1.5 text-xs text-ink-4 sm:flex-row sm:items-center sm:gap-2">
                {tag("sell")} {tb("pendingPayout")}
              </div>
              <div className="num text-xl font-extrabold leading-none tracking-[-0.03em] text-ink sm:text-2xl">{kr(pending)}</div>
              <div className="mt-1.5 text-[11.5px] text-ink-4">
                {tb("paidThisYear")} <span className="num">{kr(paidYear)}</span>
              </div>
            </Link>
            <Link href="/billing" className="min-w-0 border-l border-line pl-4">
              <div className="mb-2 flex flex-col items-start gap-1.5 text-xs text-ink-4 sm:flex-row sm:items-center sm:gap-2">
                {tag("buy")} {tb("invoicedThisYear")}
              </div>
              <div className="num text-xl font-extrabold leading-none tracking-[-0.03em] text-ink sm:text-2xl">{kr(invoiced._sum.clientTotal ?? 0)}</div>
              <div className="mt-1.5 text-[11.5px] text-ink-4">{t("feePromise").split(".")[0]}.</div>
            </Link>
          </div>
          {main && (
            <div className="mt-5 border-t border-line pt-4">
              <div className="mb-2 truncate text-xs text-ink-4">{t("budgetUsed", { title: main.title })}</div>
              <BudgetBar pct={dec(consumed.get(main.id) ?? 0).div(main.budgetMax!).mul(100).toNumber()} />
              <div className="num mt-2 text-[11.5px] text-ink-4">{t("ofBudget", { used: kr(consumed.get(main.id) ?? 0), total: kr(main.budgetMax) })}</div>
            </div>
          )}
        </Card>

        <Card title={tb("yourRoles")}>
          <Link href="/profile" className="flex items-center gap-3 border-b border-line pb-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-lilac/10 text-lilac">
              <UserRound size={18} strokeWidth={1.7} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-ink">{tb("sellerRole")}</span>
              <span className="block truncate text-[12.5px] text-ink-4">{tb("sellerRoleMeta")}</span>
            </span>
            <ChevronRight size={16} className="text-ink-3" />
          </Link>
          {orgs.map((m) => (
            <Link key={m.id} href="/organization" className="flex items-center gap-3 border-b border-line py-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-cyan/10 text-ice">
                <Building2 size={18} strokeWidth={1.7} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-ink">{tb("buyerRole")}</span>
                <span className="block truncate text-[12.5px] text-ink-4">
                  {tb("buyerRoleMeta", { org: m.organization.name, roles: m.roles.map((r) => to(`roles.${r}`)).join(", ") })}
                </span>
              </span>
              <ChevronRight size={16} className="text-ink-3" />
            </Link>
          ))}
          <p className="pt-3 text-[12.5px] text-ink-3">{tb("rolesHint")}</p>
        </Card>
      </div>

      <Card
        className="lg:col-span-2"
        title={t("assignments")}
        actions={
          <Link href="/assignments" className="btn-ghost h-7 px-2.5">
            {t("allAssignments")} <ArrowRight size={15} />
          </Link>
        }
      >
        <nav aria-label={tb("filterLabel")} className="-mx-1 mb-4 flex gap-1.5 overflow-x-auto px-1">
          {views.map((v) => (
            <Link
              key={v.key}
              href={v.key === "all" ? "/dashboard" : `/dashboard?view=${v.key}`}
              scroll={false}
              aria-current={view === v.key ? "page" : undefined}
              className={cn(
                "inline-flex h-8 shrink-0 items-center rounded-full px-3.5 text-[13px] font-semibold ring-1 ring-inset transition",
                view === v.key ? "bg-surface-3 text-ink ring-line-2" : "text-ink-3 ring-line hover:text-ink",
              )}
            >
              {v.label}
            </Link>
          ))}
        </nav>
        {cards.length === 0 ? (
          <Empty compact title={tb("noneInView")} action={<Link href="/assignments/new" className="btn-secondary">{t("newAssignment")}</Link>}>
            {tb("noneInViewHint")}
          </Empty>
        ) : (
          <div className="grid gap-3.5 md:grid-cols-2">
            {cards.map((c) => {
              const next = steps.find((s) => s.assignmentId === c.id && s.role === c.role);
              return (
                <AssignmentCard
                  key={`${c.role}:${c.id}`}
                  href={`/assignments/${c.id}`}
                  title={c.title}
                  who={c.who}
                  status={
                    <>
                      {tag(c.role)}
                      <Badge tone={c.status === "ACTIVE" ? "green" : c.status === "OPEN" ? "cyan" : "amber"}>{t(`status.${c.status}`)}</Badge>
                    </>
                  }
                  next={next ? t("next", { action: next.title }) : null}
                  index={life.get(c.id) ?? 0}
                >
                  {"budget" in c && c.budget != null && (
                    <div className="mt-3">
                      <BudgetBar pct={c.budget} height={6} />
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
