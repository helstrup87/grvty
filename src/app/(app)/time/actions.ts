"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { assignmentAudience, canApproveForClient } from "@/lib/assignments";
import { weekStart } from "@/lib/billing";
import { audit } from "@/lib/audit";
import { decideWeekCore } from "@/lib/approvals";
import { notify } from "@/lib/notify";
import { dec } from "@/lib/money";
import { fitsFrame, monthUsageHours, ongoingTermsOf, remainingHours, toHours } from "@/lib/ongoing";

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
  // Opsagt løbende aftale: tid efter slutdatoen kan ikke registreres.
  if (tm.assignment.endsAt && date > tm.assignment.endsAt) redirect(`${ret}${ret.includes("?") ? "&" : "?"}error=ended`);
  const sowVersion = await db.sowVersion.findFirst({ where: { sow: { assignmentId }, status: "APPROVED" }, select: { pricingModel: true, content: true } });
  const terms = ongoingTermsOf(sowVersion);
  const cap = terms?.capHoursPerMonth ?? null;
  const before = cap ? await monthUsageHours(assignmentId, date) : 0;
  const adding = toHours(quantity, tm.rateUnit);
  // Timebank: rammen er hård. Tid ud over rammen kan ikke registreres.
  if (cap && terms?.hard && !fitsFrame(before, adding, cap)) {
    redirect(`${ret}${ret.includes("?") ? "&" : "?"}error=frame&left=${remainingHours(before, cap)}`);
  }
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
  // Timebank: den registrering, der bruger rammen helt, giver besked til alle parter.
  if (cap && terms?.hard) {
    const after = before + adding;
    if (!fitsFrame(after, 0.01, cap)) {
      const a = await db.assignment.findUniqueOrThrow({ where: { id: assignmentId }, include: { team: true } });
      const month = date.toISOString().slice(0, 7);
      await audit(user.id, "time.frame_used", "Assignment", assignmentId, { month, cap, hours: after });
      await notify(await assignmentAudience(a, { originator: false }), "time.frame_used", {
        da: { title: `Timebanken er brugt på ${a.reference}`, body: `Alle ${cap.toLocaleString("da-DK")} timer i ${month} er registreret. Flere timer kræver en ændringsanmodning, som køberen godkender.` },
        en: { title: `The timebank is used up on ${a.reference}`, body: `All ${cap.toLocaleString("en-GB")} hours in ${month} are logged. More hours require a change request approved by the buyer.` },
      }, `/assignments/${assignmentId}/time`);
      redirect(`${ret}${ret.includes("?") ? "&" : "?"}full=1`);
    }
    redirect(ret);
  }
  // Løbende med loft: advarsel, ikke spærring. Første registrering, der krydser loftet i måneden, giver besked til alle parter.
  if (cap) {
    const after = before + adding;
    if (after > cap) {
      if (before <= cap) {
        const a = await db.assignment.findUniqueOrThrow({ where: { id: assignmentId }, include: { team: true } });
        const month = date.toISOString().slice(0, 7);
        await audit(user.id, "time.over_cap", "Assignment", assignmentId, { month, cap, hours: after });
        await notify(await assignmentAudience(a, { originator: false }), "time.over_cap", {
          da: { title: `Loftet er nået på ${a.reference}`, body: `${after.toLocaleString("da-DK")} af ${cap.toLocaleString("da-DK")} timer er registreret i ${month}. Større forbrug kræver en ændringsanmodning.` },
          en: { title: `The cap has been reached on ${a.reference}`, body: `${after.toLocaleString("en-GB")} of ${cap.toLocaleString("en-GB")} hours are logged in ${month}. More usage requires a change request.` },
        }, `/assignments/${assignmentId}/time`);
      }
      redirect(`${ret}${ret.includes("?") ? "&" : "?"}over=1`);
    }
  }
  redirect(ret);
}

export async function deleteTime(formData: FormData) {
  const user = await requireUser();
  await db.timeEntry.deleteMany({
    where: { id: s(formData, "id"), teamMember: { userId: user.id }, status: { in: ["DRAFT", "REJECTED"] } },
  });
  redirect(back(formData, "/time"));
}

/** Indsender brugerens kladder for én opgave og én uge. Returnerer antal indsendte poster. */
async function submitWeekFor(user: { id: string; name: string | null; email: string }, assignmentId: string, ws: Date) {
  const tm = await myTeamMembership(user.id, assignmentId);
  if (!tm) return 0;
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
  return res.count;
}

export async function submitWeek(formData: FormData) {
  const user = await requireUser();
  await submitWeekFor(user, s(formData, "assignmentId"), new Date(`${s(formData, "weekStart")}T00:00:00Z`));
  redirect(back(formData, "/time"));
}

/** Indsender ugen for alle de opgaver, hvor brugeren har kladder (Tid-siden). */
export async function submitWeekAll(formData: FormData) {
  const user = await requireUser();
  const ws = new Date(`${s(formData, "weekStart")}T00:00:00Z`);
  if (Number.isNaN(ws.getTime())) redirect(back(formData, "/time"));
  const drafts = await db.timeEntry.findMany({
    where: { weekStart: ws, status: { in: ["DRAFT", "REJECTED"] }, teamMember: { userId: user.id } },
    select: { assignmentId: true },
    distinct: ["assignmentId"],
  });
  for (const d of drafts) await submitWeekFor(user, d.assignmentId, ws);
  redirect(back(formData, "/time"));
}

export async function decideWeek(formData: FormData) {
  const user = await requireUser();
  const assignmentId = s(formData, "assignmentId");
  const ok = await decideWeekCore(user, {
    assignmentId,
    teamMemberId: s(formData, "teamMemberId"),
    weekStart: new Date(`${s(formData, "weekStart")}T00:00:00Z`),
    approve: s(formData, "decision") === "APPROVE",
    reason: s(formData, "reason"),
  });
  if (!ok) redirect(`/assignments/${assignmentId}/time?error=forbidden`);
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
