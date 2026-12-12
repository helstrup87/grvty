"use server";
import { redirect } from "next/navigation";
import { isSeller } from "@/lib/roles";
import { revalidatePath } from "next/cache";
import { getLocale } from "next-intl/server";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { getFeeRate, nextReference } from "@/lib/settings";
import { splitList } from "@/lib/profile";
import { AiRefusalError, AiUnavailableError, scopingTurn, summariseScoping, type ChatTurn } from "@/lib/ai";
import { assignmentAudience, canManage, loadAssignment } from "@/lib/assignments";
import { createInvitation } from "@/lib/invitations";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";

function s(formData: FormData, k: string) {
  return String(formData.get(k) ?? "").trim();
}
function numOrNull(v: string) {
  const n = Number(v.replace(/\s/g, "").replace(",", "."));
  return v && Number.isFinite(n) ? n : null;
}

async function managed(id: string) {
  const user = await requireUser();
  const { a, access } = await loadAssignment(id, user);
  if (access !== "participant" || !canManage(user, a)) redirect(`/assignments/${id}?error=forbidden`);
  return { user, a };
}

// ── Create ──────────────────────────────────────────────────

export async function createAssignment(formData: FormData) {
  const user = await requireUser();
  const title = s(formData, "title");
  if (title.length < 3) redirect("/assignments/new?error=title");
  const clientOrgId = s(formData, "clientOrgId");
  const ownClient = clientOrgId && user.memberships.some((m) => m.organizationId === clientOrgId && m.organization.type === "CLIENT");
  const compensation = ["CASH", "HYBRID", "EQUITY"].includes(s(formData, "compensationType")) ? s(formData, "compensationType") : "CASH";
  const clientContactEmail = ownClient ? null : s(formData, "clientContactEmail").toLowerCase() || null;

  const a = await db.assignment.create({
    data: {
      reference: await nextReference("GR"),
      title,
      description: s(formData, "description") || null,
      visibility: s(formData, "visibility") === "CONFIDENTIAL" ? "CONFIDENTIAL" : "OPEN",
      clientOrgId: ownClient ? clientOrgId : null,
      clientContactName: ownClient ? null : s(formData, "clientContactName") || null,
      clientContactEmail,
      createdById: user.id,
      // A member who brings in an opportunity for a client (not their own company) is the originator.
      originatorId: ownClient ? null : user.id,
      compensationType: compensation as "CASH" | "HYBRID" | "EQUITY",
      cashSharePct: compensation === "HYBRID" ? numOrNull(s(formData, "cashSharePct")) : null,
      equityTerms: compensation === "CASH" ? null : s(formData, "equityTerms") || null,
      feeRate: await getFeeRate(),
    },
  });
  await audit(user.id, "assignment.created", "Assignment", a.id);

  if (clientContactEmail && formData.get("inviteClient") === "on") {
    const existing = await db.user.findUnique({ where: { email: clientContactEmail }, include: { memberships: true } });
    const existingClientOrg = existing?.memberships[0]?.organizationId;
    if (existingClientOrg) {
      await db.assignment.update({ where: { id: a.id }, data: { clientOrgId: existingClientOrg } });
    } else if (!existing) {
      await createInvitation({
        email: clientContactEmail,
        accountType: "CLIENT",
        invitedById: user.id,
        inviterName: user.name ?? user.email,
        message: `${title}`,
        locale: await getLocale(),
      });
    }
  }
  redirect(`/assignments/${a.id}/scoping`);
}

// ── Scoping (AI interview) ──────────────────────────────────

function scopingContext(a: { title: string; description: string | null; compensationType: string; clientContactName: string | null }) {
  return [`Title: ${a.title}`, a.description && `Initial request: ${a.description}`, `Compensation: ${a.compensationType}`]
    .filter(Boolean)
    .join("\n");
}

async function scopingConversation(assignmentId: string, userId: string) {
  const existing = await db.aiConversation.findFirst({
    where: { assignmentId, kind: "SCOPING_INTERVIEW", status: "ACTIVE" },
    orderBy: { createdAt: "desc" },
  });
  return existing ?? db.aiConversation.create({ data: { assignmentId, userId, kind: "SCOPING_INTERVIEW" } });
}

function aiError(e: unknown) {
  if (e instanceof AiUnavailableError) return "ai-disabled";
  if (e instanceof AiRefusalError) return "ai-refused";
  console.error("[ai]", e);
  return "ai-failed";
}

export async function scopingSend(assignmentId: string, message: string): Promise<{ messages: ChatTurn[]; error?: string }> {
  const { user, a } = await managed(assignmentId);
  const convo = await scopingConversation(a.id, user.id);
  const messages = (convo.messages as ChatTurn[]) ?? [];
  const text = message.trim().slice(0, 4000);
  if (text) messages.push({ role: "user", content: text });
  try {
    messages.push({ role: "assistant", content: await scopingTurn(await getLocale(), scopingContext(a), messages) });
  } catch (e) {
    await db.aiConversation.update({ where: { id: convo.id }, data: { messages: messages as Prisma.InputJsonValue } });
    return { messages, error: aiError(e) };
  }
  await db.aiConversation.update({ where: { id: convo.id }, data: { messages: messages as Prisma.InputJsonValue } });
  return { messages };
}

export async function scopingFinish(formData: FormData) {
  const id = s(formData, "id");
  const { user, a } = await managed(id);
  const convo = await scopingConversation(a.id, user.id);
  const turns = convo.messages as ChatTurn[];
  if (turns.filter((t) => t.role === "user").length < 2) redirect(`/assignments/${id}/scoping?error=short`);
  try {
    const r = await summariseScoping(await getLocale(), scopingContext(a), turns);
    await db.assignment.update({
      where: { id },
      data: {
        title: r.title || a.title,
        businessProblem: r.businessProblem,
        expectedOutcome: r.expectedOutcome,
        deliverables: r.deliverables,
        capabilities: r.capabilities,
        dependencies: r.dependencies,
        risks: r.risks,
        durationWeeks: r.durationWeeks || null,
        effortDays: r.effortDays || null,
        budgetMin: r.budgetMin || null,
        budgetMax: r.budgetMax || null,
        contingencyPct: r.contingencyPct || null,
        location: r.location,
        scopingApprovedAt: null,
      },
    });
    await db.aiConversation.update({ where: { id: convo.id }, data: { status: "COMPLETED", result: r } });
  } catch (e) {
    redirect(`/assignments/${id}/scoping?error=${aiError(e)}`);
  }
  redirect(`/assignments/${id}?scoped=1`);
}

export async function scopingReset(formData: FormData) {
  const id = s(formData, "id");
  await managed(id);
  await db.aiConversation.updateMany({ where: { assignmentId: id, kind: "SCOPING_INTERVIEW", status: "ACTIVE" }, data: { status: "COMPLETED" } });
  redirect(`/assignments/${id}/scoping`);
}

// ── Edit scope / approve / publish ──────────────────────────

export async function saveScope(formData: FormData) {
  const id = s(formData, "id");
  const { user, a } = await managed(id);
  if (a.status === "ACTIVE" || a.status === "COMPLETED") redirect(`/assignments/${id}?error=locked`);
  const compensation = ["CASH", "HYBRID", "EQUITY"].includes(s(formData, "compensationType")) ? s(formData, "compensationType") : a.compensationType;
  const startDate = s(formData, "startDate");
  const location = s(formData, "location");
  await db.assignment.update({
    where: { id },
    data: {
      title: s(formData, "title") || a.title,
      description: s(formData, "description") || null,
      businessProblem: s(formData, "businessProblem") || null,
      expectedOutcome: s(formData, "expectedOutcome") || null,
      deliverables: splitLines(formData.get("deliverables")),
      capabilities: splitList(formData.get("capabilities")),
      dependencies: splitLines(formData.get("dependencies")),
      risks: splitLines(formData.get("risks")),
      durationWeeks: numOrNull(s(formData, "durationWeeks")),
      effortDays: numOrNull(s(formData, "effortDays")),
      budgetMin: numOrNull(s(formData, "budgetMin")),
      budgetMax: numOrNull(s(formData, "budgetMax")),
      contingencyPct: numOrNull(s(formData, "contingencyPct")),
      startDate: startDate ? new Date(startDate) : null,
      location: ["REMOTE", "HYBRID", "ON_SITE"].includes(location) ? (location as "REMOTE" | "HYBRID" | "ON_SITE") : null,
      visibility: s(formData, "visibility") === "CONFIDENTIAL" ? "CONFIDENTIAL" : "OPEN",
      compensationType: compensation as "CASH" | "HYBRID" | "EQUITY",
      cashSharePct: compensation === "HYBRID" ? numOrNull(s(formData, "cashSharePct")) : null,
      equityTerms: compensation === "CASH" ? null : s(formData, "equityTerms") || null,
      scopingApprovedAt: formData.get("approveScope") === "on" ? new Date() : null,
    },
  });
  await audit(user.id, "assignment.scope_saved", "Assignment", id, { approved: formData.get("approveScope") === "on" });
  redirect(`/assignments/${id}?saved=1`);
}

function splitLines(v: FormDataEntryValue | null) {
  return String(v ?? "")
    .split("\n")
    .map((x) => x.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean)
    .slice(0, 40);
}

export async function publishAssignment(formData: FormData) {
  const id = s(formData, "id");
  const { user, a } = await managed(id);
  if (!a.scopingApprovedAt) redirect(`/assignments/${id}?error=scope`);
  await db.assignment.update({ where: { id }, data: { status: "OPEN" } });
  await audit(user.id, "assignment.published", "Assignment", id);
  redirect(`/assignments/${id}/matches?published=1`);
}

export async function setAssignmentStatus(formData: FormData) {
  const id = s(formData, "id");
  const status = s(formData, "status");
  const { user, a } = await managed(id);
  if (status === "CANCELLED") {
    await db.assignment.update({ where: { id }, data: { status: "CANCELLED" } });
  } else if (status === "COMPLETED" && a.status === "ACTIVE") {
    await db.assignment.update({ where: { id }, data: { status: "COMPLETED", completedAt: new Date() } });
    const ids = await assignmentAudience(a);
    await notify(ids, "assignment.completed", {
      da: { title: `Opgaven ${a.reference} er afsluttet`, body: "Giv gerne feedback på samarbejdet." },
      en: { title: `Assignment ${a.reference} is completed`, body: "Please give feedback on the collaboration." },
    }, `/assignments/${id}/feedback`);
  } else if (status === "OPEN" && a.status === "CANCELLED") {
    await db.assignment.update({ where: { id }, data: { status: "DRAFT" } });
  }
  await audit(user.id, `assignment.${status.toLowerCase()}`, "Assignment", id);
  revalidatePath(`/assignments/${id}`);
  redirect(`/assignments/${id}`);
}

// ── Team ────────────────────────────────────────────────────

export async function addTeamMember(formData: FormData) {
  const id = s(formData, "id");
  const { user, a } = await managed(id);
  const consultantId = s(formData, "userId");
  const consultant = await db.user.findUnique({
    where: { id: consultantId },
    include: { profile: true, memberships: { include: { organization: true } } },
  });
  if (!consultant || !isSeller(consultant) || consultant.status !== "APPROVED") redirect(`/assignments/${id}/team?error=consultant`);
  const unit = ["HOUR", "DAY", "FIXED"].includes(s(formData, "rateUnit")) ? s(formData, "rateUnit") : "DAY";
  const rate = numOrNull(s(formData, "rate")) ?? Number(unit === "HOUR" ? consultant.profile?.hourlyRate ?? 0 : consultant.profile?.dayRate ?? 0);
  if (!rate || rate <= 0) redirect(`/assignments/${id}/team?error=rate`);
  const supplierOrg = consultant.memberships.find((m) => m.organization.type === "SUPPLIER");
  await db.teamMember.upsert({
    where: { assignmentId_userId: { assignmentId: id, userId: consultantId } },
    update: {
      status: "PROPOSED",
      rate,
      rateUnit: unit as "HOUR" | "DAY" | "FIXED",
      roleTitle: s(formData, "roleTitle") || null,
      allocation: s(formData, "allocation") || null,
      plannedQuantity: numOrNull(s(formData, "plannedQuantity")),
    },
    create: {
      assignmentId: id,
      userId: consultantId,
      supplierOrgId: supplierOrg?.organizationId ?? null,
      rate,
      rateUnit: unit as "HOUR" | "DAY" | "FIXED",
      roleTitle: s(formData, "roleTitle") || null,
      allocation: s(formData, "allocation") || null,
      plannedQuantity: numOrNull(s(formData, "plannedQuantity")),
    },
  });
  if (a.status === "OPEN" || a.status === "DRAFT") await db.assignment.update({ where: { id }, data: { status: "CONTRACTING" } });
  await audit(user.id, "team.member_added", "Assignment", id, { consultantId });
  await notify(consultantId, "team.proposed", {
    da: { title: `Du er foreslået til teamet på ${a.reference}`, body: `${a.title} – gennemgå opgaven og SoW, når det er klar.` },
    en: { title: `You've been proposed for the team on ${a.reference}`, body: `${a.title} – review the assignment and the SoW when it's ready.` },
  }, `/assignments/${id}`);
  redirect(`/assignments/${id}/team?added=1`);
}

export async function removeTeamMember(formData: FormData) {
  const id = s(formData, "id");
  const { user } = await managed(id);
  await db.teamMember.update({ where: { id: s(formData, "teamMemberId") }, data: { status: "REMOVED" } });
  await audit(user.id, "team.member_removed", "Assignment", id);
  redirect(`/assignments/${id}/team`);
}

export async function leaveTeam(formData: FormData) {
  const user = await requireUser();
  const id = s(formData, "id");
  await db.teamMember.updateMany({ where: { assignmentId: id, userId: user.id, status: "PROPOSED" }, data: { status: "REMOVED" } });
  await audit(user.id, "team.declined", "Assignment", id);
  redirect("/assignments");
}

export async function setSupplierOrg(formData: FormData) {
  const user = await requireUser();
  const id = s(formData, "id");
  const orgId = s(formData, "supplierOrgId");
  if (!user.memberships.some((m) => m.organizationId === orgId && m.organization.type === "SUPPLIER")) redirect(`/assignments/${id}/team`);
  await db.teamMember.updateMany({ where: { assignmentId: id, userId: user.id }, data: { supplierOrgId: orgId } });
  redirect(`/assignments/${id}/team`);
}

