/**
 * Everything the assignment header and overview need to tell "where are we, and what is
 * waiting on me": lifecycle index + per-step notes, my next actions, budget against time,
 * recent events and badge counts for the five tabs.
 */
import { cache } from "react";
import type { RateUnit } from "@prisma/client";
import { getTranslations, getLocale } from "next-intl/server";
import { db } from "./db";
import { type CurrentUser, requireUser } from "./session";
import type { AssignmentFull } from "./assignments";
import { canApproveForClient, isTeamMember, loadAssignment } from "./assignments";
import { lifecycleFor } from "./lifecycle-data";
import { allNextSteps, weekLabel } from "./next-steps";
import { dec, formatMoney } from "./money";

const DAY = 86400000;

export interface PendingWeek {
  key: string;
  week: string;
  name: string;
  qty: string;
  unit: RateUnit;
  amount: ReturnType<typeof dec>;
  waitingDays: number;
}

export async function assignmentFlow(a: AssignmentFull, user: CurrentUser) {
  const t = await getTranslations("flow");
  const locale = await getLocale();
  const kr = (v: unknown) => formatMoney(dec(v as string).toFixed(0), a.currency, locale).replace(/,00/, "");
  const dateFmt = (d: Date) => d.toLocaleDateString(locale, { day: "numeric", month: locale === "en" ? "short" : "short" });

  const [life, matchCount, submitted, approvedTime, milestones, bases, crs, steps, thread] = await Promise.all([
    lifecycleFor([a.id]),
    db.match.count({ where: { assignmentId: a.id, status: { not: "DECLINED" } } }),
    db.timeEntry.findMany({ where: { assignmentId: a.id, status: "SUBMITTED" }, include: { teamMember: { include: { user: true } } }, orderBy: { weekStart: "asc" } }),
    db.timeEntry.findMany({ where: { assignmentId: a.id, status: "APPROVED" }, include: { teamMember: true } }),
    db.milestone.findMany({ where: { assignmentId: a.id, status: { in: ["ACCEPTED", "BILLED"] } } }),
    db.invoiceBasis.findMany({ where: { assignmentId: a.id }, orderBy: { createdAt: "desc" } }),
    db.changeRequest.findMany({ where: { assignmentId: a.id, status: "PROPOSED" }, orderBy: { number: "asc" } }),
    allNextSteps(user),
    db.thread.findFirst({ where: { assignmentId: a.id }, include: { participants: { where: { userId: user.id } } } }),
  ]);
  const index = life.get(a.id) ?? 0;
  const mine = [...steps.client, ...steps.consultant, ...steps.admin].filter((s) => s.assignmentId === a.id);
  const team = a.team.filter((m) => m.status !== "REMOVED");
  const accepted = team.filter((m) => m.status === "ACCEPTED");

  // Weeks waiting for client approval, grouped per person and week.
  const groups = new Map<string, typeof submitted>();
  for (const e of submitted) {
    const k = `time:${a.id}|${e.teamMemberId}|${e.weekStart.toISOString()}`;
    groups.set(k, [...(groups.get(k) ?? []), e]);
  }
  const approver = canApproveForClient(user, a);
  const pendingWeeks: PendingWeek[] = [...groups].map(([key, list]) => {
    const tm = list[0].teamMember;
    const qty = list.reduce((s, e) => s.add(e.quantity), dec(0));
    return {
      key,
      week: weekLabel(list[0].weekStart, locale),
      name: tm.user.name ?? tm.user.email,
      qty: qty.toString(),
      unit: tm.rateUnit,
      amount: qty.mul(tm.rate),
      waitingDays: Math.floor((Date.now() - (list[0].submittedAt?.getTime() ?? Date.now())) / DAY),
    };
  });

  // Budget against time.
  let consumed = dec(0);
  for (const e of approvedTime) consumed = consumed.add(e.quantity.mul(e.teamMember.rate));
  for (const m of milestones) consumed = consumed.add(m.amount);
  const pendingTotal = pendingWeeks.reduce((s, w) => s.add(w.amount), dec(0));
  const withPending = consumed.add(pendingTotal);
  const budgetPct = a.budgetMax && dec(a.budgetMax).gt(0) ? withPending.div(a.budgetMax).mul(100).toNumber() : null;
  const start = a.startDate?.getTime();
  const totalMs = a.durationWeeks ? a.durationWeeks * 7 * DAY : null;
  const timePct = start && totalMs ? Math.min(100, Math.max(0, ((Date.now() - start) / totalMs) * 100)) : null;
  const endDate = start && totalMs ? new Date(start + totalMs) : null;
  const weekNo = start && a.durationWeeks ? Math.min(a.durationWeeks, Math.max(1, Math.ceil((Date.now() - start) / (7 * DAY)))) : null;
  const pace: "onTrack" | "ahead" | null = budgetPct == null || timePct == null ? null : budgetPct <= timePct + 10 ? "onTrack" : "ahead";

  // SoW state.
  const versions = a.sow?.versions ?? [];
  const current = versions.find((v) => v.status !== "SUPERSEDED");
  const approvedVersion = versions.find((v) => v.status === "APPROVED");
  const crLabel = (n: number) => `CR-${String(n).padStart(3, "0")}`;
  const paid = bases.find((b) => b.status === "PAID" || b.status === "SETTLED");
  const myTimeSteps = mine.filter((s) => s.key.startsWith("time:")).length;

  const notes: (string | null)[] = [
    a.scopingApprovedAt ? t("notes.scopeApproved", { date: dateFmt(a.scopingApprovedAt) }) : t("notes.scopeDraft"),
    matchCount ? t("notes.candidates", { n: matchCount }) : a.status === "DRAFT" ? null : t("notes.searching"),
    accepted.length ? accepted.map((m) => m.user.name ?? m.user.email).join(", ") : team.length ? t("notes.proposed", { n: team.length }) : null,
    current
      ? [`v${current.number}`, crs.length ? t("notes.crPending", { cr: crLabel(crs[0].number) }) : t(`notes.sow.${current.status}`)].join(" · ")
      : null,
    weekNo && a.durationWeeks && (a.status === "ACTIVE" || a.status === "COMPLETED") ? t("notes.week", { n: weekNo, total: a.durationWeeks }) : null,
    approver && pendingWeeks.length
      ? t("notes.weeksWaitingYou", { n: pendingWeeks.length })
      : myTimeSteps
        ? t("notes.weeksToSubmit", { n: myTimeSteps })
        : pendingWeeks.length
          ? t("notes.weeksWaiting", { n: pendingWeeks.length })
          : null,
    paid ? t("notes.paid", { ref: paid.reference }) : null,
  ];

  // Unread messages in the assignment thread.
  const lastRead = thread?.participants[0]?.lastReadAt ?? null;
  const unread = thread
    ? await db.message.count({ where: { threadId: thread.id, senderId: { not: user.id }, ...(lastRead ? { createdAt: { gt: lastRead } } : {}) } })
    : 0;

  const pendingSow = versions.filter((v) => v.status === "PENDING_APPROVAL").length;
  const pendingBases = bases.filter((b) => b.status === "PENDING_CLIENT_APPROVAL").length;
  const badges = {
    team: approver || user.isAdmin ? await db.match.count({ where: { assignmentId: a.id, status: { in: ["CONSULTANT_INTERESTED", "MUTUAL"] } } }) : 0,
    sow: pendingSow + (pendingSow ? 0 : crs.length),
    time: (approver ? pendingWeeks.length + pendingBases : 0) + myTimeSteps,
    messages: unread,
  };

  return {
    index,
    notes,
    attention: mine.length > 0,
    mine,
    pendingWeeks: approver ? pendingWeeks : [],
    pendingTotal,
    budget: { consumed: withPending, max: a.budgetMax, budgetPct, timePct, pace, endDate, includesPending: approver && pendingWeeks.length > 0 },
    approvedVersion,
    badges,
    unread,
    kr,
    isTeam: isTeamMember(user, a),
  };
}

/** Recent events on the assignment, newest first, from the audit trail. */
export async function recentEvents(a: AssignmentFull, take = 5) {
  const [crs, bases, ms] = await Promise.all([
    db.changeRequest.findMany({ where: { assignmentId: a.id }, select: { id: true } }),
    db.invoiceBasis.findMany({ where: { assignmentId: a.id }, select: { id: true } }),
    db.milestone.findMany({ where: { assignmentId: a.id }, select: { id: true } }),
  ]);
  const ids = [a.id, ...(a.sow?.versions.map((v) => v.id) ?? []), ...crs.map((x) => x.id), ...bases.map((x) => x.id), ...ms.map((x) => x.id)];
  return db.auditLog.findMany({
    where: { entityId: { in: ids }, action: { not: "file.accessed" } },
    include: { actor: true },
    orderBy: { createdAt: "desc" },
    take,
  });
}


/** Request-scoped: the layout and the overview page share one computation. */
export const flowFor = cache(async (id: string) => {
  const user = await requireUser();
  const { a } = await loadAssignment(id, user);
  return { a, user, flow: await assignmentFlow(a, user) };
});
