/**
 * Client approvals – shared by single-item actions and the batch approval list.
 * Nothing is ever approved automatically; every call is an explicit decision by an approver.
 */
import { db } from "./db";
import type { CurrentUser } from "./session";
import { assignmentAudience, canApproveForClient, loadAssignment } from "./assignments";
import { onBasisApproved } from "./invoicing";
import { audit } from "./audit";
import { notify, platformAdmins } from "./notify";

export async function decideWeekCore(
  user: CurrentUser,
  opts: { assignmentId: string; teamMemberId: string; weekStart: Date; approve: boolean; reason?: string },
) {
  const { a } = await loadAssignment(opts.assignmentId, user);
  if (!canApproveForClient(user, a)) return false;
  const reason = (opts.reason ?? "").slice(0, 500);
  const res = await db.timeEntry.updateMany({
    where: { assignmentId: opts.assignmentId, teamMemberId: opts.teamMemberId, weekStart: opts.weekStart, status: "SUBMITTED" },
    data: opts.approve
      ? { status: "APPROVED", approvedById: user.id, approvedAt: new Date() }
      : { status: "REJECTED", rejectionReason: reason || null },
  });
  if (res.count === 0) return false;
  const week = opts.weekStart.toISOString().slice(0, 10);
  await audit(user.id, opts.approve ? "time.approved" : "time.rejected", "Assignment", opts.assignmentId, {
    week,
    teamMemberId: opts.teamMemberId,
    entries: res.count,
    reason,
  });
  const tm = a.team.find((t) => t.id === opts.teamMemberId);
  if (tm)
    await notify(
      tm.userId,
      opts.approve ? "time.approved" : "time.rejected",
      {
        da: { title: opts.approve ? `Tid godkendt: ${a.reference}` : `Tid afvist: ${a.reference}`, body: reason || `Uge fra ${week}` },
        en: { title: opts.approve ? `Time approved: ${a.reference}` : `Time rejected: ${a.reference}`, body: reason || `Week of ${week}` },
      },
      `/assignments/${opts.assignmentId}/time`,
      { email: !opts.approve },
    );
  return true;
}

export async function decideBasisCore(user: CurrentUser, basisId: string, approve: boolean, reasonRaw?: string) {
  const b = await db.invoiceBasis.findUniqueOrThrow({ where: { id: basisId }, include: { assignment: { include: { team: true } } } });
  if (!canApproveForClient(user, b.assignment) || b.status !== "PENDING_CLIENT_APPROVAL") return false;
  const reason = (reasonRaw ?? "").slice(0, 500);
  if (approve) {
    await db.invoiceBasis.update({ where: { id: b.id }, data: { status: "APPROVED", approvedById: user.id, approvedAt: new Date() } });
    await onBasisApproved(b.id);
    const admins = await platformAdmins();
    await notify(admins.map((x) => x.id), "basis.approved", {
      da: { title: `Fakturagrundlag godkendt – klar til fakturering: ${b.reference}`, body: b.assignment.reference },
      en: { title: `Invoice basis approved – ready to invoice: ${b.reference}`, body: b.assignment.reference },
    }, "/admin/billing");
  } else {
    await db.$transaction([
      db.invoiceBasis.update({ where: { id: b.id }, data: { status: "CANCELLED" } }),
      db.timeEntry.updateMany({ where: { invoiceBasisId: b.id }, data: { invoiceBasisId: null } }),
      ...(b.milestoneId
        ? [db.milestone.update({ where: { id: b.milestoneId }, data: { status: "ACCEPTED" } }), db.invoiceBasis.update({ where: { id: b.id }, data: { milestoneId: null } })]
        : []),
    ]);
  }
  await audit(user.id, approve ? "basis.approved" : "basis.rejected", "InvoiceBasis", b.id, { reason });
  await notify(await assignmentAudience(b.assignment, { client: false }), approve ? "basis.approved" : "basis.rejected", {
    da: { title: approve ? `Fakturagrundlag godkendt af kunden: ${b.reference}` : `Fakturagrundlag afvist: ${b.reference}`, body: reason || b.assignment.reference },
    en: { title: approve ? `Invoice basis approved by the client: ${b.reference}` : `Invoice basis rejected: ${b.reference}`, body: reason || b.assignment.reference },
  }, `/assignments/${b.assignmentId}/billing`);
  return true;
}
