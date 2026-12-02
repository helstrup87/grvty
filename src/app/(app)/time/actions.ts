"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { assignmentAudience, canApproveForClient, loadAssignment } from "@/lib/assignments";
import { weekStart } from "@/lib/billing";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { dec } from "@/lib/money";

function s(formData: FormData, k: string) {
  return String(formData.get(k) ?? "").trim();
}
function back(formData: FormData, fallback: string) {
  const r = s(formData, "returnTo");
  return r.startsWith("/") ? r : fallback;
}

async function myTeamMembership(userId: string, assignmentId: string) {
  return db.teamMember.findFirst({
    where: { userId, assignmentId, status: "ACCEPTED", assignment: { status: "ACTIVE" } },
    include: { assignment: true },
  });
}

export async function logTime(formData: FormData) {
  const user = await requireUser();
  const assignmentId = s(formData, "assignmentId");
  const ret = back(formData, "/time");
  const tm = await myTeamMembership(user.id, assignmentId);
  if (!tm) redirect(`${ret}${ret.includes("?") ? "&" : "?"}error=team`);
  if (tm.rateUnit === "FIXED") redirect(`${ret}${ret.includes("?") ? "&" : "?"}error=fixed`);
  const date = new Date(`${s(formData, "date")}T00:00:00Z`);
  const quantity = Number(s(formData, "quantity").replace(",", "."));
  const max = tm.rateUnit === "DAY" ? 1 : 24;
  if (Number.isNaN(date.getTime()) || !(quantity > 0) || quantity > max) redirect(`${ret}${ret.includes("?") ? "&" : "?"}error=quantity`);
  await db.timeEntry.create({
    data: {
      assignmentId,
      teamMemberId: tm.id,
      date,
      weekStart: weekStart(date),
      quantity: dec(quantity),
      unit: tm.rateUnit,
      description: s(formData, "description").slice(0, 500) || null,
    },
  });
  redirect(ret);
}

export async function deleteTime(formData: FormData) {
  const user = await requireUser();
  await db.timeEntry.deleteMany({
    where: { id: s(formData, "id"), teamMember: { userId: user.id }, status: { in: ["DRAFT", "REJECTED"] } },
  });
  redirect(back(formData, "/time"));
}

export async function submitWeek(formData: FormData) {
  const user = await requireUser();
  const assignmentId = s(formData, "assignmentId");
  const ws = new Date(`${s(formData, "weekStart")}T00:00:00Z`);
  const tm = await myTeamMembership(user.id, assignmentId);
  if (!tm) redirect(back(formData, "/time"));
  const res = await db.timeEntry.updateMany({
    where: { teamMemberId: tm.id, weekStart: ws, status: { in: ["DRAFT", "REJECTED"] } },
    data: { status: "SUBMITTED", submittedAt: new Date(), rejectionReason: null, remindersSent: 0, lastReminderAt: null },
  });
  if (res.count > 0) {
    await audit(user.id, "time.submitted", "Assignment", assignmentId, { week: ws.toISOString().slice(0, 10), entries: res.count });
    const a = await db.assignment.findUniqueOrThrow({ where: { id: assignmentId } });
    const approvers = a.clientOrgId
      ? (await db.membership.findMany({ where: { organizationId: a.clientOrgId, roles: { hasSome: ["APPROVER", "OWNER"] } } })).map((m) => m.userId)
      : [];
    await notify(approvers, "time.submitted", {
      da: { title: `Tid til godkendelse: ${user.name ?? user.email}`, body: `${a.reference} · uge fra ${ws.toISOString().slice(0, 10)}` },
      en: { title: `Time for approval: ${user.name ?? user.email}`, body: `${a.reference} · week of ${ws.toISOString().slice(0, 10)}` },
    }, `/assignments/${assignmentId}/time`);
  }
  redirect(back(formData, "/time"));
}

export async function decideWeek(formData: FormData) {
  const user = await requireUser();
  const assignmentId = s(formData, "assignmentId");
  const { a } = await loadAssignment(assignmentId, user);
  if (!canApproveForClient(user, a)) redirect(`/assignments/${assignmentId}/time?error=forbidden`);
  const ws = new Date(`${s(formData, "weekStart")}T00:00:00Z`);
  const teamMemberId = s(formData, "teamMemberId");
  const approve = s(formData, "decision") === "APPROVE";
  const reason = s(formData, "reason").slice(0, 500);
  const res = await db.timeEntry.updateMany({
    where: { assignmentId, teamMemberId, weekStart: ws, status: "SUBMITTED" },
    data: approve
      ? { status: "APPROVED", approvedById: user.id, approvedAt: new Date() }
      : { status: "REJECTED", rejectionReason: reason || null },
  });
  await audit(user.id, approve ? "time.approved" : "time.rejected", "Assignment", assignmentId, {
    week: ws.toISOString().slice(0, 10),
    teamMemberId,
    entries: res.count,
    reason,
  });
  const tm = a.team.find((t) => t.id === teamMemberId);
  if (tm)
    await notify(tm.userId, approve ? "time.approved" : "time.rejected", {
      da: { title: approve ? `Tid godkendt: ${a.reference}` : `Tid afvist: ${a.reference}`, body: reason || `Uge fra ${ws.toISOString().slice(0, 10)}` },
      en: { title: approve ? `Time approved: ${a.reference}` : `Time rejected: ${a.reference}`, body: reason || `Week of ${ws.toISOString().slice(0, 10)}` },
    }, `/assignments/${assignmentId}/time`, { email: !approve });
  redirect(back(formData, `/assignments/${assignmentId}/time`));
}

// ── Milestones (fixed price) ────────────────────────────────

export async function markMilestoneDelivered(formData: FormData) {
  const user = await requireUser();
  const m = await db.milestone.findUniqueOrThrow({ where: { id: s(formData, "milestoneId") }, include: { assignment: { include: { team: true } } } });
  if (!m.assignment.team.some((t) => t.userId === user.id && t.status === "ACCEPTED") || m.status !== "PLANNED") redirect(`/assignments/${m.assignmentId}/time`);
  await db.milestone.update({ where: { id: m.id }, data: { status: "DELIVERED", deliveredAt: new Date() } });
  await audit(user.id, "milestone.delivered", "Milestone", m.id);
  await notify(await assignmentAudience(m.assignment, { team: false, originator: false }), "milestone.delivered", {
    da: { title: `Milepæl leveret: ${m.title}`, body: `${m.assignment.reference} – godkend leverancen.` },
    en: { title: `Milestone delivered: ${m.title}`, body: `${m.assignment.reference} – please accept the delivery.` },
  }, `/assignments/${m.assignmentId}/time`);
  redirect(`/assignments/${m.assignmentId}/time`);
}

export async function acceptMilestone(formData: FormData) {
  const user = await requireUser();
  const m = await db.milestone.findUniqueOrThrow({ where: { id: s(formData, "milestoneId") }, include: { assignment: true } });
  if (!canApproveForClient(user, m.assignment) || m.status !== "DELIVERED") redirect(`/assignments/${m.assignmentId}/time?error=forbidden`);
  await db.milestone.update({ where: { id: m.id }, data: { status: "ACCEPTED", acceptedAt: new Date(), acceptedById: user.id } });
  await audit(user.id, "milestone.accepted", "Milestone", m.id);
  const { createMilestoneBasis } = await import("@/lib/invoicing");
  await createMilestoneBasis(m.id);
  redirect(`/assignments/${m.assignmentId}/billing`);
}
