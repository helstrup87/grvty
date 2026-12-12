"use server";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { db } from "@/lib/db";
import { requireUser, hasOrgRole } from "@/lib/session";
import { assignmentAudience, canManage, loadAssignment } from "@/lib/assignments";
import { matchableProfiles, needText, rankProfiles, requiresStagedDisclosure } from "@/lib/matching";
import { AiRefusalError, AiUnavailableError } from "@/lib/ai";
import { ensureThread } from "@/lib/threads";
import { CLIENT_DECLINE_REASONS, CONSULTANT_DECLINE_REASONS } from "@/lib/match-fit";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";

function s(formData: FormData, k: string) {
  return String(formData.get(k) ?? "").trim();
}

const reason = (v: string, list: readonly string[]) => (list.includes(v) ? v : "OTHER");

/** Status ud fra hvem der har sagt ja: bruges, når et nej fortrydes. */
function statusFrom(m: { consultantInterestedAt: Date | null; clientInterestedAt: Date | null }) {
  if (m.consultantInterestedAt && m.clientInterestedAt) return "MUTUAL" as const;
  if (m.consultantInterestedAt) return "CONSULTANT_INTERESTED" as const;
  if (m.clientInterestedAt) return "CLIENT_INTERESTED" as const;
  return "SUGGESTED" as const;
}

export async function runAssignmentMatching(formData: FormData) {
  const id = s(formData, "id");
  const user = await requireUser();
  const { a, access } = await loadAssignment(id, user);
  if (access !== "participant" || !canManage(user, a)) redirect(`/assignments/${id}/matches?error=forbidden`);
  const existing = await db.match.findMany({ where: { assignmentId: id }, select: { consultantUserId: true } });
  const exclude = [...existing.map((m) => m.consultantUserId), ...a.team.map((t) => t.userId), a.createdById];
  const profiles = await matchableProfiles(exclude);
  let ranked;
  try {
    ranked = await rankProfiles(await getLocale(), needText(a), a.capabilities, profiles, 10);
  } catch (e) {
    if (!(e instanceof AiUnavailableError) && !(e instanceof AiRefusalError)) console.error("[matching]", e);
    redirect(`/assignments/${id}/matches?error=ai`);
  }
  for (const r of ranked) {
    await db.match.create({
      data: { assignmentId: id, consultantUserId: r.userId, source: "AI", score: r.score, rationale: r.rationale },
    });
    await notify(r.userId, "match.suggested", {
      da: { title: "Ny opgave der matcher din profil", body: a.visibility === "CONFIDENTIAL" ? "En fortrolig opgave." : a.title },
      en: { title: "New assignment matching your profile", body: a.visibility === "CONFIDENTIAL" ? "A confidential assignment." : a.title },
    }, `/assignments/${id}`);
  }
  await audit(user.id, "matching.run", "Assignment", id, { count: ranked.length });
  redirect(`/assignments/${id}/matches?ran=${ranked.length}`);
}

async function maybeReveal(matchId: string) {
  const m = await db.match.findUniqueOrThrow({
    where: { id: matchId },
    include: { assignment: { include: { team: true } }, search: true, consultant: { include: { profile: true } } },
  });
  if (m.status !== "MUTUAL" || m.identityRevealedAt) return;
  const staged = requiresStagedDisclosure({
    confidential: Boolean(m.search) || m.assignment?.visibility === "CONFIDENTIAL",
    profileVisibility: m.consultant.profile?.visibility,
  });
  if (staged && !(m.ndaClientAcceptedAt && m.ndaConsultantAcceptedAt)) return;
  await db.match.update({ where: { id: m.id }, data: { identityRevealedAt: new Date() } });
  const otherSide = m.assignment ? await assignmentAudience(m.assignment, { team: false }) : [m.search!.ownerId];
  await ensureThread({
    matchId: m.id,
    assignmentId: m.assignmentId,
    subject: m.assignment?.title ?? m.search?.title,
    participantIds: [m.consultantUserId, ...otherSide],
  });
  await notify([m.consultantUserId, ...otherSide], "match.revealed", {
    da: { title: "Match: identiteter er nu delt", body: "I kan nu skrive sammen i Grvty." },
    en: { title: "Match: identities are now shared", body: "You can now message each other in Grvty." },
  }, "/messages");
}

export async function clientRespond(formData: FormData) {
  const user = await requireUser();
  const m = await db.match.findUniqueOrThrow({ where: { id: s(formData, "matchId") }, include: { assignment: { include: { team: true } }, search: true } });
  const back = m.assignmentId ? `/assignments/${m.assignmentId}/matches` : `/searches/${m.searchId}`;
  const allowed = m.assignment
    ? Boolean(m.assignment.clientOrgId ? hasOrgRole(user, m.assignment.clientOrgId, "MANAGER") : m.assignment.createdById === user.id) || user.isAdmin
    : m.search?.ownerId === user.id;
  if (!allowed) redirect(`${back}?error=forbidden`);
  if (s(formData, "response") === "DECLINE") {
    await db.match.update({
      where: { id: m.id },
      data: { status: "DECLINED", declinedAt: new Date(), declinedBy: "CLIENT", declineReason: reason(s(formData, "reason"), CLIENT_DECLINE_REASONS) },
    });
  } else {
    const mutual = m.status === "CONSULTANT_INTERESTED";
    await db.match.update({
      where: { id: m.id },
      data: { status: mutual ? "MUTUAL" : "CLIENT_INTERESTED", clientInterestedAt: new Date() },
    });
    await notify(m.consultantUserId, "match.client_interested", {
      da: { title: mutual ? "Gensidig interesse!" : "En køber er interesseret i dig", body: m.assignment?.visibility === "CONFIDENTIAL" || m.search ? "Fortrolig mulighed." : m.assignment?.title },
      en: { title: mutual ? "Mutual interest!" : "A buyer is interested in you", body: m.assignment?.visibility === "CONFIDENTIAL" || m.search ? "Confidential opportunity." : m.assignment?.title },
    }, m.assignmentId ? `/assignments/${m.assignmentId}` : `/matches`);
    if (mutual) await maybeReveal(m.id);
  }
  await audit(user.id, "match.client_response", "Match", m.id, { response: s(formData, "response") });
  redirect(back);
}

/** Consultant expresses (or declines) interest in an assignment – from a match or the opportunity board. */
export async function consultantRespond(formData: FormData) {
  const user = await requireUser();
  const assignmentId = s(formData, "assignmentId");
  const searchMatchId = s(formData, "matchId");
  const decline = s(formData, "response") === "DECLINE";
  let match;
  if (assignmentId) {
    const { access } = await loadAssignment(assignmentId, user);
    if (access === "participant") redirect(`/assignments/${assignmentId}`);
    match = await db.match.upsert({
      where: { assignmentId_consultantUserId: { assignmentId, consultantUserId: user.id } },
      update: {},
      create: { assignmentId, consultantUserId: user.id, source: "SELF" },
    });
  } else {
    match = await db.match.findFirst({ where: { id: searchMatchId, consultantUserId: user.id } });
    if (!match) redirect("/matches");
  }
  if (decline) {
    await db.match.update({
      where: { id: match.id },
      data: { status: "DECLINED", declinedAt: new Date(), declinedBy: "CONSULTANT", declineReason: reason(s(formData, "reason"), CONSULTANT_DECLINE_REASONS) },
    });
  } else {
    const mutual = match.status === "CLIENT_INTERESTED";
    await db.match.update({
      where: { id: match.id },
      data: { status: mutual ? "MUTUAL" : "CONSULTANT_INTERESTED", consultantInterestedAt: new Date() },
    });
    const full = await db.match.findUniqueOrThrow({ where: { id: match.id }, include: { assignment: { include: { team: true } }, search: true } });
    const recipients = full.assignment ? await assignmentAudience(full.assignment, { team: false }) : [full.search!.ownerId];
    await notify(recipients, "match.consultant_interested", {
      da: { title: mutual ? "Gensidig interesse!" : "En konsulent er interesseret", body: full.assignment?.title ?? full.search?.title },
      en: { title: mutual ? "Mutual interest!" : "A consultant is interested", body: full.assignment?.title ?? full.search?.title },
    }, full.assignmentId ? `/assignments/${full.assignmentId}/matches` : `/searches/${full.searchId}`);
    if (mutual) await maybeReveal(match.id);
  }
  await audit(user.id, "match.consultant_response", "Match", match.id, { decline });
  const back = s(formData, "back");
  redirect(back.startsWith("/") ? back : assignmentId ? `/assignments/${assignmentId}` : "/matches");
}

/** Fortryd et nej. Kun den, der sagde nej, kan fortryde, og kun så længe matchet stadig er afvist. */
export async function undoDecline(formData: FormData) {
  const user = await requireUser();
  const m = await db.match.findUniqueOrThrow({ where: { id: s(formData, "matchId") }, include: { assignment: true, search: true } });
  const isConsultant = m.consultantUserId === user.id;
  const isClient = m.assignment
    ? Boolean(m.assignment.clientOrgId ? hasOrgRole(user, m.assignment.clientOrgId, "MANAGER") : m.assignment.createdById === user.id) || user.isAdmin
    : m.search?.ownerId === user.id;
  const back = isConsultant ? "/matches?tab=declined" : m.assignmentId ? `/assignments/${m.assignmentId}/matches` : `/searches/${m.searchId}`;
  const mine = (isConsultant && m.declinedBy === "CONSULTANT") || (isClient && m.declinedBy === "CLIENT");
  if (m.status !== "DECLINED" || !mine) redirect(back);
  await db.match.update({ where: { id: m.id }, data: { status: statusFrom(m), declinedAt: null, declinedBy: null, declineReason: null } });
  await audit(user.id, "match.decline_undone", "Match", m.id);
  redirect(back);
}

/** Either side accepts the standard NDA / confidentiality terms for a mutual match. */
export async function acceptNda(formData: FormData) {
  const user = await requireUser();
  const m = await db.match.findUniqueOrThrow({ where: { id: s(formData, "matchId") }, include: { assignment: true, search: true } });
  const isConsultant = m.consultantUserId === user.id;
  const isClient = m.assignment
    ? Boolean(m.assignment.clientOrgId ? hasOrgRole(user, m.assignment.clientOrgId, "MANAGER") : m.assignment.createdById === user.id)
    : m.search?.ownerId === user.id;
  if (!isConsultant && !isClient) redirect("/matches");
  await db.match.update({
    where: { id: m.id },
    data: isConsultant ? { ndaConsultantAcceptedAt: new Date() } : { ndaClientAcceptedAt: new Date() },
  });
  await audit(user.id, "match.nda_accepted", "Match", m.id, { side: isConsultant ? "consultant" : "client" });
  await maybeReveal(m.id);
  redirect(isConsultant ? "/matches" : m.assignmentId ? `/assignments/${m.assignmentId}/matches` : `/searches/${m.searchId}`);
}
