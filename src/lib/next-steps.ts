/**
 * "Næste skridt" – everything that needs the current user's action, per role.
 * Used by the overview, the navigation badges and the assignment pages.
 */
import { getTranslations, getLocale } from "next-intl/server";
import { db } from "./db";
import type { CurrentUser } from "./session";
import { requiresStagedDisclosure } from "./matching";
import { dec, formatMoney, formatNumber } from "./money";
import type { NextStepIcon } from "@/components/ds/next-step";

export interface NextStep {
  key: string;
  icon: NextStepIcon;
  title: string;
  meta?: string;
  href: string;
  action: string;
  tone?: "violet" | "cyan" | "amber";
  score?: number;
  assignmentId?: string;
  amount?: string;
}

function weekLabel(d: Date, locale: string) {
  // ISO week number
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = x.getUTCDay() || 7;
  x.setUTCDate(x.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(x.getUTCFullYear(), 0, 1));
  const w = Math.ceil(((x.getTime() - y0.getTime()) / 86400000 + 1) / 7);
  return locale === "en" ? `Week ${w}` : `Uge ${w}`;
}
export { weekLabel };

export async function consultantNextSteps(user: CurrentUser): Promise<NextStep[]> {
  const t = await getTranslations("next");
  const locale = await getLocale();
  const steps: NextStep[] = [];

  // Weeks with draft/rejected time to submit
  const drafts = await db.timeEntry.findMany({
    where: { teamMember: { userId: user.id }, status: { in: ["DRAFT", "REJECTED"] } },
    include: { assignment: { include: { clientOrg: true } } },
    orderBy: { weekStart: "asc" },
  });
  const weeks = new Map<string, typeof drafts>();
  for (const e of drafts) weeks.set(`${e.assignmentId}|${e.weekStart.toISOString()}`, [...(weeks.get(`${e.assignmentId}|${e.weekStart.toISOString()}`) ?? []), e]);
  for (const [k, list] of weeks) {
    const a = list[0].assignment;
    const qty = list.reduce((s, e) => s.add(e.quantity), dec(0));
    steps.push({
      key: `time:${k}`,
      icon: "time",
      title: t("submitWeek", { week: weekLabel(list[0].weekStart, locale), client: a.clientOrg?.name ?? a.title }),
      meta: t(list.some((e) => e.status === "REJECTED") ? "rejectedMeta" : "draftMeta", { qty: qty.toString() }),
      href: `/assignments/${a.id}/time`,
      action: t("submitAction"),
      assignmentId: a.id,
    });
  }

  // Matches waiting for the consultant
  const matches = await db.match.findMany({
    where: { consultantUserId: user.id, status: { in: ["SUGGESTED", "CLIENT_INTERESTED", "MUTUAL"] } },
    include: { assignment: true, search: true, consultant: { include: { profile: true } } },
    orderBy: { score: "desc" },
    take: 5,
  });
  for (const m of matches) {
    const confidential = Boolean(m.search) || m.assignment?.visibility === "CONFIDENTIAL";
    const staged = requiresStagedDisclosure({ confidential, profileVisibility: m.consultant.profile?.visibility });
    if (m.status === "MUTUAL" && (!staged || m.identityRevealedAt || m.ndaConsultantAcceptedAt)) continue;
    const title = m.assignment && !confidential ? m.assignment.title : t("confidentialOpportunity");
    steps.push({
      key: `match:${m.id}`,
      icon: m.status === "MUTUAL" ? "nda" : "match",
      tone: "cyan",
      title,
      score: m.score ?? undefined,
      meta: m.status === "CLIENT_INTERESTED" ? t("clientInterested") : m.status === "MUTUAL" ? t("ndaNeeded") : t("newMatch"),
      href: m.assignmentId ? `/assignments/${m.assignmentId}` : "/matches",
      action: m.status === "MUTUAL" ? t("ndaAction") : t("matchAction"),
      assignmentId: m.assignmentId ?? undefined,
    });
  }

  // SoW versions awaiting this consultant's approval
  const sows = await db.sowVersion.findMany({
    where: { status: "PENDING_APPROVAL", approvals: { none: { userId: user.id } }, sow: { assignment: { team: { some: { userId: user.id, status: { not: "REMOVED" } } } } } },
    include: { sow: { include: { assignment: true } }, changeRequest: true },
  });
  for (const v of sows) {
    steps.push({
      key: `sow:${v.id}`,
      icon: "sow",
      title: v.changeRequest ? t("approveCr", { n: String(v.changeRequest.number).padStart(3, "0") }) : t("approveSow", { v: v.number }),
      meta: v.changeRequest ? v.changeRequest.title : v.sow.assignment.title,
      href: `/assignments/${v.sow.assignmentId}/sow`,
      action: t("reviewAction"),
      assignmentId: v.sow.assignmentId,
    });
  }

  // Profile and company setup
  const profile = await db.consultantProfile.findUnique({ where: { userId: user.id } });
  if (!profile || profile.status !== "APPROVED") {
    steps.push({ key: "profile", icon: "profile", title: t("finishProfile"), meta: t("finishProfileMeta"), href: "/onboarding", action: t("continueAction") });
  }
  const inTeam = await db.teamMember.count({ where: { userId: user.id, status: { not: "REMOVED" } } });
  if (inTeam > 0 && !user.memberships.some((m) => m.organization.type === "SUPPLIER")) {
    steps.push({ key: "org", icon: "org", tone: "amber", title: t("createCompany"), meta: t("createCompanyMeta"), href: "/organization?new=1", action: t("createAction") });
  }
  return steps;
}

export async function clientNextSteps(user: CurrentUser): Promise<NextStep[]> {
  const t = await getTranslations("next");
  const locale = await getLocale();
  const orgIds = user.memberships
    .filter((m) => m.organization.type === "CLIENT" && m.roles.some((r) => r === "APPROVER" || r === "OWNER"))
    .map((m) => m.organizationId);
  const managerOrgIds = user.memberships
    .filter((m) => m.organization.type === "CLIENT" && m.roles.some((r) => r === "MANAGER" || r === "OWNER"))
    .map((m) => m.organizationId);
  const steps: NextStep[] = [];
  if (orgIds.length) {
    const time = await db.timeEntry.findMany({
      where: { status: "SUBMITTED", assignment: { clientOrgId: { in: orgIds } } },
      include: { assignment: true, teamMember: { include: { user: true } } },
      orderBy: { weekStart: "asc" },
    });
    const groups = new Map<string, typeof time>();
    for (const e of time) {
      const k = `${e.assignmentId}|${e.teamMemberId}|${e.weekStart.toISOString()}`;
      groups.set(k, [...(groups.get(k) ?? []), e]);
    }
    for (const [k, list] of groups) {
      const tm = list[0].teamMember;
      const qty = list.reduce((s, e) => s.add(e.quantity), dec(0));
      const amount = qty.mul(tm.rate);
      const days = Math.floor((Date.now() - (list[0].submittedAt?.getTime() ?? Date.now())) / 86400000);
      steps.push({
        key: `time:${k}`,
        icon: "time",
        title: t("approveWeek", { week: weekLabel(list[0].weekStart, locale), name: tm.user.name ?? tm.user.email }),
        meta: `${list[0].assignment.title} · ${formatNumber(qty, locale)} ${tm.rateUnit === "DAY" ? t("days") : t("hours")} · ${days > 0 ? t("waitingDays", { n: days }) : t("submittedToday")}`,
        href: `/assignments/${list[0].assignmentId}/time`,
        action: t("reviewAction"),
        assignmentId: list[0].assignmentId,
        amount: formatMoney(amount.toFixed(0), list[0].assignment.currency, locale).replace(/,00/, ""),
      });
    }
    const bases = await db.invoiceBasis.findMany({ where: { status: "PENDING_CLIENT_APPROVAL", assignment: { clientOrgId: { in: orgIds } } }, include: { assignment: true } });
    for (const b of bases)
      steps.push({
        key: `basis:${b.id}`,
        icon: "money",
        title: t("approveBasis", { ref: b.reference }),
        meta: `${b.assignment.title} · ${t("inclFee")}`,
        href: `/assignments/${b.assignmentId}/billing`,
        action: t("reviewAction"),
        assignmentId: b.assignmentId,
        amount: formatMoney(b.clientTotal.toFixed(0), b.currency, locale).replace(/,00/, ""),
      });
    const sows = await db.sowVersion.findMany({
      where: { status: "PENDING_APPROVAL", approvals: { none: { party: "CLIENT" } }, sow: { assignment: { clientOrgId: { in: orgIds } } } },
      include: { sow: { include: { assignment: true } }, changeRequest: true },
    });
    for (const v of sows)
      steps.push({
        key: `sow:${v.id}`,
        icon: "sow",
        tone: "amber",
        title: v.changeRequest ? t("approveCr", { n: String(v.changeRequest.number).padStart(3, "0") }) : t("approveSow", { v: v.number }),
        meta: v.changeRequest ? `${v.sow.assignment.title} · ${v.changeRequest.title}` : v.sow.assignment.title,
        href: `/assignments/${v.sow.assignmentId}/sow`,
        action: t("reviewAction"),
        assignmentId: v.sow.assignmentId,
      });
    const milestones = await db.milestone.findMany({ where: { status: "DELIVERED", assignment: { clientOrgId: { in: orgIds } } }, include: { assignment: true } });
    for (const m of milestones)
      steps.push({ key: `ms:${m.id}`, icon: "sow", title: t("acceptMilestone", { title: m.title }), meta: m.assignment.title, href: `/assignments/${m.assignmentId}/time`, action: t("reviewAction"), assignmentId: m.assignmentId });
  }
  if (managerOrgIds.length) {
    const interested = await db.match.findMany({
      where: { status: "CONSULTANT_INTERESTED", assignment: { clientOrgId: { in: managerOrgIds } } },
      include: { assignment: true },
    });
    for (const m of interested)
      steps.push({ key: `match:${m.id}`, icon: "match", tone: "cyan", title: t("consultantInterested"), meta: m.assignment!.title, href: `/assignments/${m.assignmentId}/matches`, action: t("matchAction"), score: m.score ?? undefined, assignmentId: m.assignmentId ?? undefined });
    const nda = await db.match.findMany({
      where: { status: "MUTUAL", identityRevealedAt: null, ndaClientAcceptedAt: null, OR: [{ assignment: { clientOrgId: { in: managerOrgIds } } }, { search: { ownerId: user.id } }] },
      include: { assignment: true, search: true },
    });
    for (const m of nda)
      steps.push({ key: `nda:${m.id}`, icon: "nda", tone: "cyan", title: t("ndaNeededClient"), meta: m.assignment?.title ?? m.search?.title, href: m.assignmentId ? `/assignments/${m.assignmentId}/matches` : `/searches/${m.searchId}`, action: t("ndaAction") });
  }
  return steps;
}

export async function adminNextSteps(): Promise<NextStep[]> {
  const t = await getTranslations("next");
  const locale = await getLocale();
  const steps: NextStep[] = [];
  const applicants = await db.user.findMany({
    where: { status: { in: ["PENDING", "INVITED"] }, applicationMessage: { not: null }, deletedAt: null },
    include: { invitedBy: true, memberships: { include: { organization: true } } },
    orderBy: { createdAt: "asc" },
  });
  for (const u of applicants)
    steps.push({
      key: `user:${u.id}`,
      icon: "profile",
      title: t(u.accountType === "CLIENT" ? "applicantClient" : "applicantConsultant", { name: u.memberships[0]?.organization.name ?? u.name ?? u.email }),
      meta: u.invitedBy ? t("invitedBy", { name: u.invitedBy.name ?? u.invitedBy.email }) : t("openApplication"),
      href: "/admin/members",
      action: t("reviewAction"),
    });
  const certs = await db.certification.findMany({ where: { verified: false, fileId: { not: null } }, include: { profile: { include: { user: true } } } });
  for (const c of certs)
    steps.push({ key: `cert:${c.id}`, icon: "verify", tone: "amber", title: `${c.name} · ${c.profile.user.name ?? c.profile.user.email}`, meta: t("verifyCertMeta"), href: "/admin/members", action: t("verifyAction") });
  const toInvoice = await db.invoiceBasis.findMany({ where: { status: "APPROVED" }, include: { assignment: { include: { clientOrg: true } } } });
  for (const b of toInvoice)
    steps.push({ key: `inv:${b.id}`, icon: "money", tone: "cyan", title: t("readyToInvoice", { ref: b.reference }), meta: b.assignment.clientOrg?.name ?? "", href: "/admin/billing", action: t("invoiceAction"), amount: formatMoney(b.clientTotal.toFixed(0), b.currency, locale).replace(/,00/, "") });
  const toPay = await db.payout.count({ where: { status: "PENDING", invoiceBasis: { status: "PAID" } } });
  if (toPay) steps.push({ key: "payouts", icon: "money", title: t("payoutsReady", { n: toPay }), href: "/admin/billing", action: t("payoutAction") });
  return steps;
}

/** All next steps for the user across roles (used for the action badge). */
export async function allNextSteps(user: CurrentUser) {
  const isClient = user.memberships.some((m) => m.organization.type === "CLIENT");
  const [c, k, a] = await Promise.all([
    user.accountType === "CONSULTANT" ? consultantNextSteps(user) : Promise.resolve([]),
    isClient ? clientNextSteps(user) : Promise.resolve([]),
    user.isAdmin ? adminNextSteps() : Promise.resolve([]),
  ]);
  return { consultant: c, client: k, admin: a, total: c.length + k.length + a.length };
}
