"use server";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import {
  approvedSowVersion,
  assignmentAudience,
  canApproveForClient,
  canManage,
  currentSowVersion,
  isTeamMember,
  loadAssignment,
} from "@/lib/assignments";
import { buildSowContent, sowHash, type SowContent, type SowMilestone } from "@/lib/sow";
import { audit, clientIp, userAgent } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { dec } from "@/lib/money";
import { DEFAULT_NOTICE_DAYS, endDateAfterNotice, isMonthlyFrame, ongoingTermsOf } from "@/lib/ongoing";
import { leadProblem } from "@/lib/team-model";

function s(formData: FormData, k: string) {
  return String(formData.get(k) ?? "").trim();
}
function lines(v: string) {
  return v
    .split("\n")
    .map((x) => x.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean);
}
function numOrNull(v: string) {
  const n = Number(v.replace(/\s/g, "").replace(",", "."));
  return v && Number.isFinite(n) ? n : null;
}

async function load(id: string) {
  const user = await requireUser();
  const { a, access } = await loadAssignment(id, user);
  if (access !== "participant") redirect(`/assignments/${id}`);
  return { user, a };
}

export async function generateSowDraft(formData: FormData) {
  const id = s(formData, "id");
  const { user, a } = await load(id);
  if (!canManage(user, a)) redirect(`/assignments/${id}/sow?error=forbidden`);
  if (a.team.filter((t) => t.status !== "REMOVED").length === 0) redirect(`/assignments/${id}/sow?error=team`);
  const locale = await getLocale();
  const sow = a.sow ?? (await db.statementOfWork.create({ data: { assignmentId: id }, include: { versions: { include: { approvals: { include: { user: true } } } } } }));
  const latest = currentSowVersion(a);
  const approved = approvedSowVersion(a);
  if (latest && latest.status === "PENDING_APPROVAL") redirect(`/assignments/${id}/sow?error=pending`);

  if (latest && latest.status === "DRAFT") {
    // Refresh parties/team & estimate but keep edited text.
    const content = buildSowContent(a, latest.locale, latest.content as unknown as SowContent);
    await db.sowVersion.update({ where: { id: latest.id }, data: { content: content as unknown as Prisma.InputJsonValue } });
  } else {
    const base = (approved?.content as unknown as SowContent | undefined) ?? null;
    const content = buildSowContent(a, locale, base);
    await db.sowVersion.create({
      data: {
        sowId: sow.id,
        number: (latest?.number ?? 0) + 1,
        locale,
        content: content as unknown as Prisma.InputJsonValue,
        pricingModel: approved?.pricingModel ?? "TIME_AND_MATERIALS",
        billingCycle: approved?.billingCycle ?? "MONTHLY",
        currency: a.currency,
        feeRate: a.feeRate,
        referrerId: a.originatorId,
        referralPct: approved?.referralPct ?? (a.originatorId ? 5 : null),
        referralMonths: approved?.referralMonths ?? (a.originatorId ? 12 : null),
      },
    });
  }
  await audit(user.id, "sow.draft_generated", "Assignment", id);
  redirect(`/assignments/${id}/sow?edit=1`);
}

export async function saveSow(formData: FormData) {
  const id = s(formData, "id");
  const { user, a } = await load(id);
  const v = currentSowVersion(a);
  const isOriginator = a.originatorId === user.id;
  if (!v || v.status !== "DRAFT" || !(canManage(user, a) || isOriginator)) redirect(`/assignments/${id}/sow?error=forbidden`);
  const prev = v.content as unknown as SowContent;
  const milestones: SowMilestone[] = lines(s(formData, "milestones")).map((l) => {
    const [title, amount, dueDate] = l.split("|").map((x) => x.trim());
    return { title, amount: numOrNull(amount ?? "") ?? 0, dueDate: dueDate && /^\d{4}-\d{2}-\d{2}$/.test(dueDate) ? dueDate : null };
  });
  const content: SowContent = canManage(user, a)
    ? {
        ...prev,
        background: s(formData, "background"),
        objectives: s(formData, "objectives"),
        deliverables: lines(s(formData, "deliverables")),
        startDate: s(formData, "startDate") || null,
        durationWeeks: numOrNull(s(formData, "durationWeeks")),
        milestones,
        dependencies: lines(s(formData, "dependencies")),
        risks: lines(s(formData, "risks")),
        responsibilities: { client: s(formData, "respClient"), consultant: s(formData, "respConsultant") },
        changeRules: s(formData, "changeRules"),
        confidentiality: s(formData, "confidentiality"),
        intellectualProperty: s(formData, "intellectualProperty"),
      }
    : prev;
  const pm = s(formData, "pricingModel");
  const pricingModel = pm === "FIXED_MILESTONES" || pm === "ONGOING" || pm === "TIMEBANK" ? pm : "TIME_AND_MATERIALS";
  if (canManage(user, a)) {
    if (isMonthlyFrame(pricingModel)) {
      const cap = numOrNull(s(formData, "capHours"));
      const notice = numOrNull(s(formData, "noticeDays"));
      content.ongoing = {
        capHoursPerMonth: cap != null && cap > 0 ? Math.min(744, cap) : null,
        noticeDays: notice != null && notice >= 0 ? Math.min(365, Math.round(notice)) : DEFAULT_NOTICE_DAYS,
      };
    } else delete content.ongoing;
    // Teammodel: låses med SoW'en. Ledende sælger kræver mindst to sælgere og et selskab at udbetale til.
    const leadUserId = s(formData, "leadUserId");
    content.team = s(formData, "teamModel") === "LEAD" ? { model: "LEAD", leadUserId: leadUserId || null } : { model: "INDIVIDUAL", leadUserId: null };
  }
  const pct = numOrNull(s(formData, "referralPct"));
  const months = numOrNull(s(formData, "referralMonths"));
  await db.sowVersion.update({
    where: { id: v.id },
    data: {
      content: content as unknown as Prisma.InputJsonValue,
      ...(canManage(user, a)
        ? { pricingModel, billingCycle: pricingModel === "FIXED_MILESTONES" ? "MILESTONE" : "MONTHLY" }
        : {}),
      // Referral terms are proposed by the originator (or managers on their behalf).
      ...(a.originatorId
        ? {
            referralPct: pct != null ? Math.max(0, Math.min(50, pct)) : null,
            referralMonths: months != null ? Math.max(0, Math.min(60, Math.round(months))) : null,
          }
        : {}),
    },
  });
  await audit(user.id, "sow.saved", "SowVersion", v.id);
  redirect(`/assignments/${id}/sow?saved=1`);
}

export async function submitSow(formData: FormData) {
  const id = s(formData, "id");
  const { user, a } = await load(id);
  const v = currentSowVersion(a);
  if (!v || v.status !== "DRAFT" || !canManage(user, a)) redirect(`/assignments/${id}/sow?error=forbidden`);
  if (!a.clientOrgId) redirect(`/assignments/${id}/sow?error=client`);
  const content = v.content as unknown as SowContent;
  if (v.pricingModel === "FIXED_MILESTONES" && content.milestones.length === 0) redirect(`/assignments/${id}/sow?error=milestones`);
  if (content.team?.model === "LEAD" && leadProblem({ model: "LEAD", leadUserId: content.team.leadUserId }, content.parties.consultants)) redirect(`/assignments/${id}/sow?error=lead`);
  if (isMonthlyFrame(v.pricingModel) && (!content.ongoing?.capHoursPerMonth || content.ongoing.noticeDays == null)) redirect(`/assignments/${id}/sow?error=ongoing`);
  const hash = sowHash(v);
  await db.sowVersion.update({ where: { id: v.id }, data: { status: "PENDING_APPROVAL", contentHash: hash } });
  await audit(user.id, "sow.submitted", "SowVersion", v.id, { hash });
  await notify(await assignmentAudience(a, { originator: true }), "sow.pending", {
    da: { title: `SoW til godkendelse: ${a.reference} v${v.number}`, body: a.title },
    en: { title: `SoW for approval: ${a.reference} v${v.number}`, body: a.title },
  }, `/assignments/${id}/sow`);
  redirect(`/assignments/${id}/sow?submitted=1`);
}

export async function approveSow(formData: FormData) {
  const id = s(formData, "id");
  const { user, a } = await load(id);
  const v = a.sow?.versions.find((x) => x.id === s(formData, "versionId"));
  if (!v || v.status !== "PENDING_APPROVAL") redirect(`/assignments/${id}/sow?error=state`);
  const content = v.content as unknown as SowContent;
  const asConsultant = content.parties.consultants.some((c) => c.userId === user.id);
  const asClient = canApproveForClient(user, a);
  const party = formData.get("party") === "CONSULTANT" ? "CONSULTANT" : "CLIENT";
  if ((party === "CLIENT" && !asClient) || (party === "CONSULTANT" && !asConsultant)) redirect(`/assignments/${id}/sow?error=forbidden`);
  // Protect against approving content that changed after it was sent for approval.
  const hash = sowHash(v);
  if (hash !== v.contentHash || s(formData, "hash") !== v.contentHash) redirect(`/assignments/${id}/sow?error=hash`);

  await db.sowApproval.upsert({
    where: { versionId_userId: { versionId: v.id, userId: user.id } },
    update: {},
    create: { versionId: v.id, userId: user.id, party, method: "IN_APP", contentHash: hash, ip: await clientIp(), userAgent: await userAgent() },
  });
  await audit(user.id, "sow.approved_by_party", "SowVersion", v.id, { party, hash });

  const approvals = await db.sowApproval.findMany({ where: { versionId: v.id } });
  const clientOk = approvals.some((x) => x.party === "CLIENT");
  const consultantsOk = content.parties.consultants.every((c) => approvals.some((x) => x.userId === c.userId && x.party === "CONSULTANT"));

  if (clientOk && consultantsOk) {
    await db.$transaction(async (tx) => {
      await tx.sowVersion.updateMany({ where: { sowId: v.sowId, status: "APPROVED" }, data: { status: "SUPERSEDED" } });
      await tx.sowVersion.update({ where: { id: v.id }, data: { status: "APPROVED", lockedAt: new Date() } });
      await tx.teamMember.updateMany({
        where: { assignmentId: id, userId: { in: content.parties.consultants.map((c) => c.userId) }, status: { not: "REMOVED" } },
        data: { status: "ACCEPTED" },
      });
      // Rates in the approved SoW are the binding rates.
      for (const c of content.parties.consultants) {
        await tx.teamMember.updateMany({
          where: { assignmentId: id, userId: c.userId },
          data: { rate: dec(c.rate), rateUnit: c.unit },
        });
      }
      await tx.assignment.update({
        where: { id },
        data: {
          status: a.status === "COMPLETED" ? "COMPLETED" : "ACTIVE",
          durationWeeks: content.durationWeeks ?? undefined,
          budgetMax: content.estimate.budgetMax ? dec(content.estimate.budgetMax) : undefined,
          startDate: content.startDate ? new Date(content.startDate) : undefined,
        },
      });
      if (v.pricingModel === "FIXED_MILESTONES") {
        await tx.milestone.deleteMany({ where: { assignmentId: id, status: "PLANNED" } });
        const kept = await tx.milestone.findMany({ where: { assignmentId: id } });
        let order = kept.length;
        for (const m of content.milestones) {
          if (kept.some((k) => k.title === m.title)) continue;
          await tx.milestone.create({
            data: { assignmentId: id, title: m.title, amount: dec(m.amount), dueDate: m.dueDate ? new Date(m.dueDate) : null, sortOrder: order++ },
          });
        }
      }
      if (v.changeRequestId) {
        await tx.changeRequest.update({ where: { id: v.changeRequestId }, data: { status: "APPROVED", decidedAt: new Date() } });
      }
    });
    await audit(user.id, "sow.fully_approved", "SowVersion", v.id, { hash });
    await notify(await assignmentAudience(a), "sow.approved", {
      da: { title: `SoW godkendt af alle parter: ${a.reference} v${v.number}`, body: "Opgaven er aktiv. Tid kan nu registreres." },
      en: { title: `SoW approved by all parties: ${a.reference} v${v.number}`, body: "The assignment is active. Time can now be logged." },
    }, `/assignments/${id}/sow`);
  }
  redirect(`/assignments/${id}/sow?approved=1`);
}

export async function rejectSow(formData: FormData) {
  const id = s(formData, "id");
  const { user, a } = await load(id);
  const v = a.sow?.versions.find((x) => x.id === s(formData, "versionId"));
  if (!v || v.status !== "PENDING_APPROVAL") redirect(`/assignments/${id}/sow?error=state`);
  const content = v.content as unknown as SowContent;
  const allowed = canApproveForClient(user, a) || content.parties.consultants.some((c) => c.userId === user.id) || canManage(user, a);
  if (!allowed) redirect(`/assignments/${id}/sow?error=forbidden`);
  const reason = s(formData, "reason").slice(0, 1000);
  if (v.changeRequestId) {
    await db.$transaction([
      db.sowVersion.update({ where: { id: v.id }, data: { status: "SUPERSEDED" } }),
      db.changeRequest.update({ where: { id: v.changeRequestId }, data: { status: "REJECTED", decidedAt: new Date() } }),
    ]);
  } else {
    await db.$transaction([
      db.sowApproval.deleteMany({ where: { versionId: v.id } }),
      db.sowVersion.update({ where: { id: v.id }, data: { status: "DRAFT", contentHash: null } }),
    ]);
  }
  await audit(user.id, "sow.rejected", "SowVersion", v.id, { reason });
  await notify(await assignmentAudience(a), "sow.rejected", {
    da: { title: `SoW sendt tilbage: ${a.reference} v${v.number}`, body: reason || "Uden begrundelse." },
    en: { title: `SoW sent back: ${a.reference} v${v.number}`, body: reason || "No reason given." },
  }, `/assignments/${id}/sow`);
  redirect(`/assignments/${id}/sow`);
}

// ── Change requests ─────────────────────────────────────────

export async function createChangeRequest(formData: FormData) {
  const id = s(formData, "id");
  const { user, a } = await load(id);
  const allowed = canManage(user, a) || isTeamMember(user, a, true);
  const approved = approvedSowVersion(a);
  if (!allowed || !approved) redirect(`/assignments/${id}/changes?error=forbidden`);
  if (a.sow!.versions.some((v) => v.status === "PENDING_APPROVAL" || v.status === "DRAFT")) redirect(`/assignments/${id}/changes?error=pending`);
  const title = s(formData, "title");
  const description = s(formData, "description");
  if (!title || !description) redirect(`/assignments/${id}/changes?error=fields`);
  const deltaQuantity = numOrNull(s(formData, "deltaQuantity"));
  const deltaBudget = numOrNull(s(formData, "deltaBudget"));
  const deltaWeeks = numOrNull(s(formData, "deltaWeeks"));
  const number = (await db.changeRequest.count({ where: { assignmentId: id } })) + 1;
  const prev = approved.content as unknown as SowContent;

  const cr = await db.changeRequest.create({
    data: {
      assignmentId: id,
      number,
      title,
      description,
      deltaQuantity,
      deltaBudget,
      deltaWeeks: deltaWeeks != null ? Math.round(deltaWeeks) : null,
      createdById: user.id,
    },
  });
  const content: SowContent = {
    ...prev,
    durationWeeks: prev.durationWeeks != null && deltaWeeks ? prev.durationWeeks + Math.round(deltaWeeks) : prev.durationWeeks,
    estimate: {
      ...prev.estimate,
      effortDays: prev.estimate.effortDays && deltaQuantity ? String(Number(prev.estimate.effortDays) + deltaQuantity) : prev.estimate.effortDays,
      budgetMax: prev.estimate.budgetMax && deltaBudget ? String(Number(prev.estimate.budgetMax) + deltaBudget) : prev.estimate.budgetMax,
    },
    changes: [...prev.changes, { number, title, description }],
  };
  // Løbende aftale og timebank: ændringen i timer flytter loftet/rammen pr. måned i stedet for estimatet.
  if (isMonthlyFrame(approved.pricingModel) && prev.ongoing) {
    content.estimate = prev.estimate;
    const cap = prev.ongoing.capHoursPerMonth;
    content.ongoing = { ...prev.ongoing, capHoursPerMonth: cap != null && deltaQuantity ? Math.max(1, cap + deltaQuantity) : cap };
  }
  const versionData = {
    sowId: approved.sowId,
    number: (currentSowVersion(a)?.number ?? approved.number) + 1,
    locale: approved.locale,
    content: content as unknown as Prisma.InputJsonValue,
    pricingModel: approved.pricingModel,
    billingCycle: approved.billingCycle,
    currency: approved.currency,
    feeRate: approved.feeRate,
    referrerId: approved.referrerId,
    referralPct: approved.referralPct,
    referralMonths: approved.referralMonths,
    changeRequestId: cr.id,
    status: "PENDING_APPROVAL" as const,
  };
  await db.sowVersion.create({ data: { ...versionData, contentHash: sowHash(versionData) } });
  await audit(user.id, "change_request.created", "ChangeRequest", cr.id);
  await notify(await assignmentAudience(a), "change_request.created", {
    da: { title: `Ændringsanmodning CR-${String(number).padStart(3, "0")} på ${a.reference}`, body: title },
    en: { title: `Change request CR-${String(number).padStart(3, "0")} on ${a.reference}`, body: title },
  }, `/assignments/${id}/sow`);
  redirect(`/assignments/${id}/sow?cr=1`);
}

export async function withdrawChangeRequest(formData: FormData) {
  const id = s(formData, "id");
  const { user, a } = await load(id);
  const cr = await db.changeRequest.findFirst({ where: { id: s(formData, "crId"), assignmentId: id, status: "PROPOSED" }, include: { sowVersion: true } });
  if (!cr || (cr.createdById !== user.id && !canManage(user, a))) redirect(`/assignments/${id}/changes`);
  await db.$transaction([
    db.changeRequest.update({ where: { id: cr.id }, data: { status: "WITHDRAWN", decidedAt: new Date() } }),
    ...(cr.sowVersion ? [db.sowVersion.update({ where: { id: cr.sowVersion.id }, data: { status: "SUPERSEDED" } })] : []),
  ]);
  await audit(user.id, "change_request.withdrawn", "ChangeRequest", cr.id);
  redirect(`/assignments/${id}/changes`);
}

/** Opsig en løbende aftale. Begge parter kan opsige. Slutdatoen er i dag plus varslet fra den godkendte SoW. */
export async function giveNotice(formData: FormData) {
  const id = s(formData, "id");
  const { user, a } = await load(id);
  const terms = ongoingTermsOf(approvedSowVersion(a));
  const allowed = canManage(user, a) || canApproveForClient(user, a) || isTeamMember(user, a, true);
  if (!terms || !allowed || a.noticeGivenAt || a.status !== "ACTIVE") redirect(`/assignments/${id}/sow?error=forbidden`);
  const now = new Date();
  const endsAt = endDateAfterNotice(now, terms.noticeDays ?? DEFAULT_NOTICE_DAYS);
  await db.assignment.update({ where: { id }, data: { noticeGivenAt: now, noticeGivenById: user.id, endsAt } });
  await audit(user.id, "assignment.notice_given", "Assignment", id, { endsAt: endsAt.toISOString().slice(0, 10) });
  const d = endsAt.toISOString().slice(0, 10);
  await notify(await assignmentAudience(a, { originator: true }), "assignment.notice", {
    da: { title: `${a.reference} er opsagt`, body: `${user.name ?? user.email} har opsagt aftalen. Sidste dag er ${d}.` },
    en: { title: `${a.reference} has been terminated`, body: `${user.name ?? user.email} terminated the agreement. The last day is ${d}.` },
  }, `/assignments/${id}/sow`);
  redirect(`/assignments/${id}/sow?notice=1`);
}
