import Link from "next/link";
import { getTranslations, getLocale } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { db } from "@/lib/db";
import type { CurrentUser } from "@/lib/session";
import { consultantNextSteps, weekLabel } from "@/lib/next-steps";
import { consultantCalendar } from "@/lib/calendar";
import { lifecycleFor } from "@/lib/lifecycle-data";
import { weekPattern, WEEKDAYS } from "@/lib/profile";
import { dec, formatMoney } from "@/lib/money";
import { Badge, Card, Celebrate, Empty, PageHeader } from "@/components/ui";
import { NextStepRow } from "@/components/ds/next-step";
import { WeekCalendar } from "@/components/ds/week-calendar";
import { AssignmentCard } from "./assignment-card";
import { greeting } from "./greeting";

export async function ConsultantOverview({ user }: { user: CurrentUser }) {
  const t = await getTranslations("dash");
  const locale = await getLocale();
  const kr = (v: unknown) => formatMoney(dec(v as string).toFixed(0), "DKK", locale).replace(/,00/, "");
  const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
  const [steps, calendar, profile, payouts, team, mutual] = await Promise.all([
    consultantNextSteps(user),
    consultantCalendar(user.id),
    db.consultantProfile.findUnique({ where: { userId: user.id } }),
    db.payout.findMany({ where: { recipientUserId: user.id, createdAt: { gte: monthStart } } }),
    db.teamMember.findMany({
      where: { userId: user.id, status: { not: "REMOVED" }, assignment: { status: { in: ["ACTIVE", "CONTRACTING", "OPEN"] } } },
      include: { assignment: { include: { clientOrg: true } } },
      orderBy: { createdAt: "asc" },
    }),
    db.match.findFirst({
      where: { consultantUserId: user.id, status: "MUTUAL", updatedAt: { gte: new Date(Date.now() - 3 * 86400000) } },
      include: { assignment: true },
      orderBy: { updatedAt: "desc" },
    }),
  ]);
  const life = await lifecycleFor(team.map((x) => x.assignmentId));
  const sum = (kind?: "CONSULTANT" | "REFERRAL", status?: "PAID" | "PENDING") =>
    payouts.filter((p) => (!kind || p.kind === kind) && (!status || p.status === status)).reduce((s, p) => s.add(p.amount), dec(0));
  const net = sum("CONSULTANT");
  const referral = sum("REFERRAL");
  const paid = sum(undefined, "PAID");
  const pending = sum(undefined, "PENDING");
  const total = paid.add(pending);
  const wp = profile ? weekPattern(profile) : {};
  const count = (r: string) => WEEKDAYS.filter((d) => wp[d] === r).length;
  const equityTeam = team.find((x) => x.assignment.compensationType !== "CASH");
  const first = (user.name ?? user.email).split(/[\s@]/)[0];
  const action = steps.filter((s) => s.key !== "profile").length;

  return (
    <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
      <div className="lg:col-span-2">
        <PageHeader
          compact
          title={`${await greeting(first)}.`}
          keyword={action ? t("waitingThings", { n: action }) : t("allDone")}
          subtitle={t("weekSummary", {
            week: weekLabel(new Date(), locale),
            consulting: count("CONSULTING") + count("FRACTIONAL"),
            equity: count("STARTUP"),
            free: count("FREE"),
          })}
        />
        {mutual && (
          <div className="mt-5">
            <Celebrate title={t("mutualCelebrate", { title: mutual.assignment && mutual.assignment.visibility !== "CONFIDENTIAL" ? mutual.assignment.title : t("confidentialOpportunity") })}>
              {t("mutualCelebrateBody")}
            </Celebrate>
          </div>
        )}
      </div>

      <Card title={t("nextSteps")} actions={steps.length ? <Badge tone="violet">{t("needsAction", { n: steps.length })}</Badge> : null}>
        {steps.length === 0 ? (
          <Empty title={t("nothingWaiting")}>{t("nothingWaitingHint")}</Empty>
        ) : (
          steps.map((s, i) => (
            <NextStepRow
              key={s.key}
              icon={s.icon}
              tone={s.tone}
              title={s.title}
              meta={s.meta}
              href={s.href}
              action={s.action}
              primary={i === 0}
              extra={s.score != null ? <Badge tone="cyan">{t("matchScore", { n: s.score })}</Badge> : null}
            />
          ))
        )}
      </Card>

      <Card title={t("money")} actions={<Badge>{new Date().toLocaleDateString(locale, { month: "long" })}</Badge>}>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="mb-1.5 text-xs text-ink-4">{t("netToYou")}</div>
            <div className="num text-2xl font-extrabold sm:text-[30px] leading-none tracking-[-0.03em] text-ink">{kr(net)}</div>
          </div>
          <div>
            <div className="mb-1.5 text-xs text-ink-4">{t("fromCreated")}</div>
            <div className="num text-2xl font-extrabold sm:text-[30px] leading-none tracking-[-0.03em] text-ice">{kr(referral)}</div>
          </div>
        </div>
        <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-surface-3">
          {total.gt(0) && <span className="bg-violet" style={{ width: `${paid.div(total).mul(100).toFixed(0)}%` }} />}
        </div>
        <div className="mt-2 flex gap-4 text-[11.5px] text-ink-4">
          <span>{t("paidOut", { amount: kr(paid) })}</span>
          <span>{t("awaiting", { amount: kr(pending) })}</span>
        </div>
        {(profile?.compensation === "CASH_AND_EQUITY" || equityTeam) && (
          <div className="mt-5 border-t border-line pt-4">
            <div className="mb-1 text-xs text-ink-4">{t("futureOwnership")}</div>
            <div className="text-base font-bold text-lilac">
              {equityTeam
                ? t("equityAt", { days: profile?.equityDaysPerWeek ?? 1, company: equityTeam.assignment.clientOrg?.name ?? equityTeam.assignment.title })
                : t("equityOpen", { days: profile?.equityDaysPerWeek ?? 1 })}
            </div>
            <div className="mt-0.5 text-xs text-ink-4">{t("equityDisclaimer")}</div>
          </div>
        )}
      </Card>

      <Card
        className="lg:col-span-2"
        title={t("nextFourWeeks")}
        actions={
          <>
            {profile?.dayRate && <Badge>{t("dayRate", { amount: kr(profile.dayRate) })}</Badge>}
            <Link href="/profile?edit=terms" className="btn-ghost h-7 px-2.5">
              {t("editWeek")}
            </Link>
          </>
        }
      >
        <WeekCalendar weeks={calendar} />
      </Card>

      <Card
        className="lg:col-span-2"
        title={t("activeAssignments")}
        actions={
          <Link href="/assignments" className="btn-ghost h-7 px-2.5">
            {t("allAssignments")} <ArrowRight size={15} />
          </Link>
        }
      >
        {team.length === 0 ? (
          <Empty title={t("noAssignments")} action={<Link href="/opportunities" className="btn-secondary">{t("seeOpportunities")}</Link>}>
            {t("noAssignmentsHint")}
          </Empty>
        ) : (
          <div className="grid gap-3.5 md:grid-cols-2">
            {team.map((x) => {
              const a = x.assignment;
              const next = steps.find((s) => s.assignmentId === a.id);
              return (
                <AssignmentCard
                  key={x.id}
                  href={`/assignments/${a.id}`}
                  title={a.title}
                  who={`${a.clientOrg?.name ?? "–"} · ${a.reference}${x.allocation ? ` · ${x.allocation}` : ""}`}
                  status={
                    a.status === "ACTIVE" ? (
                      <Badge tone="green">{t("status.ACTIVE")}</Badge>
                    ) : (
                      <Badge tone="amber">{t(`status.${a.status}`)}</Badge>
                    )
                  }
                  next={next ? t("next", { action: next.title }) : null}
                  index={life.get(a.id) ?? 0}
                />
              );
            })}
          </div>
        )}
      </Card>

    </div>
  );
}
