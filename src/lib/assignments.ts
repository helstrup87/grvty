import type { Assignment, Prisma, TeamMember } from "@prisma/client";
import { isSeller } from "./roles";
import { notFound } from "next/navigation";
import { db } from "./db";
import { isPastEnd } from "./ongoing";
import { type CurrentUser, hasOrgRole } from "./session";

export type AssignmentWithTeam = Assignment & { team: TeamMember[] };

export const assignmentInclude = {
  clientOrg: true,
  createdBy: true,
  originator: true,
  team: { include: { user: { include: { profile: true } }, supplierOrg: true }, orderBy: { createdAt: "asc" } },
  sow: { include: { versions: { include: { approvals: { include: { user: true } } }, orderBy: { number: "desc" } } } },
} satisfies Prisma.AssignmentInclude;

export type AssignmentFull = Prisma.AssignmentGetPayload<{ include: typeof assignmentInclude }>;

export function isClientMember(user: CurrentUser, a: Pick<Assignment, "clientOrgId">) {
  return Boolean(a.clientOrgId && user.memberships.some((m) => m.organizationId === a.clientOrgId));
}

export function isTeamMember(user: CurrentUser, a: AssignmentWithTeam, acceptedOnly = false) {
  return a.team.some((t) => t.userId === user.id && t.status !== "REMOVED" && (!acceptedOnly || t.status === "ACCEPTED"));
}

/** Who may edit scoping, publish, manage team and draft the SoW. */
export function canManage(user: CurrentUser, a: AssignmentWithTeam) {
  if (user.isAdmin) return true;
  if (a.clientOrgId) return hasOrgRole(user, a.clientOrgId, "MANAGER");
  return a.createdById === user.id || a.originatorId === user.id;
}

/** Who may approve on behalf of the client (SoW, change requests, time, invoice basis). */
export function canApproveForClient(user: CurrentUser, a: Pick<Assignment, "clientOrgId">) {
  return Boolean(a.clientOrgId && hasOrgRole(user, a.clientOrgId, "APPROVER"));
}

export function canViewFinance(user: CurrentUser, a: AssignmentWithTeam) {
  if (user.isAdmin) return true;
  if (a.clientOrgId && hasOrgRole(user, a.clientOrgId, "FINANCE", "APPROVER")) return true;
  return isTeamMember(user, a) || a.originatorId === user.id;
}

/** Participants with full (non-anonymised) access to the assignment. */
export function isParticipant(user: CurrentUser, a: AssignmentWithTeam) {
  return (
    user.isAdmin ||
    isClientMember(user, a) ||
    a.createdById === user.id ||
    a.originatorId === user.id ||
    isTeamMember(user, a)
  );
}

export type AccessLevel = "participant" | "candidate" | "board";

/**
 * Loads an assignment and checks access. Consultants that are matched (or browsing an
 * open opportunity) get a limited view; confidential assignments are anonymised for them.
 */
export async function loadAssignment(id: string, user: CurrentUser) {
  let a = await db.assignment.findUnique({ where: { id }, include: assignmentInclude });
  if (!a) notFound();
  // Opsagt aftale efter slutdatoen: luk den nu, hvis al tid er godkendt (det daglige job gør det samme).
  if (a.status === "ACTIVE" && isPastEnd(a.endsAt)) {
    const { closeIfEnded } = await import("./close-ended");
    if ((await closeIfEnded(id)) === "closed") a = (await db.assignment.findUnique({ where: { id }, include: assignmentInclude }))!;
  }
  if (isParticipant(user, a)) return { a, access: "participant" as AccessLevel };
  const match = await db.match.findUnique({ where: { assignmentId_consultantUserId: { assignmentId: id, consultantUserId: user.id } } });
  if (match && match.status !== "DECLINED") return { a, access: "candidate" as AccessLevel, match };
  if (a.visibility === "OPEN" && a.status === "OPEN" && isSeller(user) && user.status === "APPROVED")
    return { a, access: "board" as AccessLevel };
  notFound();
}

export function myAssignmentsWhere(user: CurrentUser): Prisma.AssignmentWhereInput {
  const orgIds = user.memberships.filter((m) => m.organization.type === "CLIENT").map((m) => m.organizationId);
  return {
    OR: [
      { clientOrgId: { in: orgIds } },
      { createdById: user.id },
      { originatorId: user.id },
      { team: { some: { userId: user.id, status: { not: "REMOVED" } } } },
    ],
  };
}

export function currentSowVersion(a: AssignmentFull) {
  return a.sow?.versions[0] ?? null;
}

export function approvedSowVersion(a: AssignmentFull) {
  return a.sow?.versions.find((v) => v.status === "APPROVED") ?? null;
}

/** People to notify about an assignment event (client managers/approvers, team, originator). */
export async function assignmentAudience(a: AssignmentWithTeam, opts: { client?: boolean; team?: boolean; originator?: boolean } = {}) {
  const ids = new Set<string>();
  if (opts.client !== false && a.clientOrgId) {
    const ms = await db.membership.findMany({ where: { organizationId: a.clientOrgId } });
    ms.forEach((m) => ids.add(m.userId));
  }
  if (opts.client !== false && !a.clientOrgId) ids.add(a.createdById);
  if (opts.team !== false) a.team.filter((t) => t.status !== "REMOVED").forEach((t) => ids.add(t.userId));
  if (opts.originator !== false && a.originatorId) ids.add(a.originatorId);
  return [...ids];
}

/** Link assignments created for a not-yet-registered client to the client's new organization. */
export async function linkPendingAssignments(email: string, organizationId: string) {
  await db.assignment.updateMany({
    where: { clientOrgId: null, clientContactEmail: email.toLowerCase() },
    data: { clientOrgId: organizationId },
  });
}
