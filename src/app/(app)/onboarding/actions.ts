"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getLocale } from "next-intl/server";
import mammoth from "mammoth";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { storeFile } from "@/lib/storage";
import {
  AiRefusalError,
  AiUnavailableError,
  analyseCv,
  profileInterviewTurn,
  summariseProfileInterview,
  type ChatTurn,
} from "@/lib/ai";
import { ensureProfile, splitList, weekPattern, withSources, WEEKDAYS, DAY_ROLES, type DayRole } from "@/lib/profile";
import { audit } from "@/lib/audit";
import { notify, platformAdmins } from "@/lib/notify";

async function consultant() {
  const user = await requireUser({ allowPending: true });
  if (user.accountType !== "CONSULTANT") redirect("/dashboard");
  return user;
}

function aiErrorCode(e: unknown) {
  if (e instanceof AiUnavailableError) return "ai-disabled";
  if (e instanceof AiRefusalError) return "ai-refused";
  console.error("[ai]", e);
  return "ai-failed";
}

// ── Step 1: CV upload & AI analysis ─────────────────────────

export async function uploadCv(formData: FormData) {
  const user = await consultant();
  const file = formData.get("cv");
  if (!(file instanceof File) || file.size === 0) redirect("/onboarding?step=cv&error=file");
  let stored;
  try {
    stored = await storeFile(user.id, file, "CV");
  } catch {
    redirect("/onboarding?step=cv&error=file");
  }
  const profile = await ensureProfile(user.id);
  await db.consultantProfile.update({ where: { id: profile.id }, data: { cvFileId: stored.record.id } });
  await audit(user.id, "profile.cv_uploaded", "ConsultantProfile", profile.id);

  let text: string | undefined;
  if (file.type !== "application/pdf") {
    text = (await mammoth.extractRawText({ buffer: stored.data })).value;
  }
  try {
    const cv = await analyseCv({ data: stored.data, mimeType: file.type, text }, await getLocale());
    const fields = ["headline", "summary", "yearsExperience", "capabilities", "industries", "responsibilities", "education", "languages"];
    await db.$transaction(async (tx) => {
      await tx.consultantProfile.update({
        where: { id: profile.id },
        data: {
          headline: cv.headline || null,
          summary: cv.summary || null,
          yearsExperience: cv.yearsExperience || null,
          capabilities: cv.capabilities,
          industries: cv.industries,
          responsibilities: cv.responsibilities || null,
          education: cv.education || null,
          languages: cv.languages,
          fieldSources: withSources(profile, fields, "AI"),
        },
      });
      if (cv.name && !user.name) await tx.user.update({ where: { id: user.id }, data: { name: cv.name } });
      for (const c of cv.certifications.slice(0, 15)) {
        await tx.certification.create({ data: { profileId: profile.id, name: c.name, issuer: c.issuer || null } });
      }
    });
  } catch (e) {
    redirect(`/onboarding?step=profile&error=${aiErrorCode(e)}`);
  }
  redirect("/onboarding?step=profile");
}

// ── Step 2: AI interview ────────────────────────────────────

async function interviewConversation(userId: string) {
  const existing = await db.aiConversation.findFirst({
    where: { userId, kind: "PROFILE_INTERVIEW" },
    orderBy: { createdAt: "desc" },
  });
  return existing ?? db.aiConversation.create({ data: { userId, kind: "PROFILE_INTERVIEW" } });
}

function profileContext(p: Awaited<ReturnType<typeof ensureProfile>>) {
  return [
    p.headline && `Headline: ${p.headline}`,
    p.summary && `Summary: ${p.summary}`,
    p.yearsExperience && `Years of experience: ${p.yearsExperience}`,
    p.capabilities.length && `Capabilities: ${p.capabilities.join(", ")}`,
    p.industries.length && `Industries: ${p.industries.join(", ")}`,
  ]
    .filter(Boolean)
    .join("\n") || "(no CV uploaded yet)";
}

export type InterviewState = { messages: ChatTurn[]; error?: string };

export async function interviewSend(message: string): Promise<InterviewState> {
  const user = await consultant();
  const profile = await ensureProfile(user.id);
  const convo = await interviewConversation(user.id);
  const messages = (convo.messages as ChatTurn[]) ?? [];
  const text = message.trim().slice(0, 4000);
  if (text) messages.push({ role: "user", content: text });
  try {
    const reply = await profileInterviewTurn(await getLocale(), profileContext(profile), messages);
    messages.push({ role: "assistant", content: reply });
  } catch (e) {
    if (text) {
      await db.aiConversation.update({ where: { id: convo.id }, data: { messages: messages as Prisma.InputJsonValue } });
    }
    return { messages, error: aiErrorCode(e) };
  }
  await db.aiConversation.update({
    where: { id: convo.id },
    data: { messages: messages as Prisma.InputJsonValue, status: "ACTIVE" },
  });
  return { messages };
}

export async function interviewReset() {
  const user = await consultant();
  await db.aiConversation.create({ data: { userId: user.id, kind: "PROFILE_INTERVIEW" } });
  revalidatePath("/onboarding");
}

export async function interviewFinish() {
  const user = await consultant();
  const profile = await ensureProfile(user.id);
  const convo = await interviewConversation(user.id);
  const turns = convo.messages as ChatTurn[];
  if (turns.filter((t) => t.role === "user").length < 2) redirect("/onboarding?step=interview&error=short");
  try {
    const r = await summariseProfileInterview(await getLocale(), turns);
    const pattern: Record<string, DayRole> = {};
    WEEKDAYS.forEach((d, i) => {
      if (i < r.daysPerWeek) pattern[d] = "CONSULTING";
      else if (r.openToEquity && i < r.daysPerWeek + r.equityDaysPerWeek) pattern[d] = "STARTUP";
      else pattern[d] = "FREE";
    });
    const availableFrom = /^\d{4}-\d{2}-\d{2}$/.test(r.availableFrom) ? new Date(r.availableFrom) : null;
    const fields = ["ambitions", "preferredWork", "weekPattern", "availableFrom", "unavailableMonths", "dayRate", "hourlyRate", "contractLength", "locations", "compensation"];
    await db.consultantProfile.update({
      where: { id: profile.id },
      data: {
        ambitions: r.ambitions || profile.ambitions,
        preferredWork: r.preferredWork || profile.preferredWork,
        aiInterviewSummary: r.summary,
        weekPattern: r.daysPerWeek > 0 ? pattern : weekPattern(profile),
        availableFrom: availableFrom ?? profile.availableFrom,
        unavailableMonths: r.unavailableMonths.filter((m) => m >= 1 && m <= 12),
        dayRate: r.dayRate > 0 ? r.dayRate : profile.dayRate,
        hourlyRate: r.hourlyRate > 0 ? r.hourlyRate : profile.hourlyRate,
        contractLength: r.contractLength,
        locations: r.locations.length ? r.locations : profile.locations,
        compensation: r.openToEquity ? "CASH_AND_EQUITY" : "CASH_ONLY",
        equityDaysPerWeek: r.openToEquity ? r.equityDaysPerWeek || null : null,
        fieldSources: withSources(profile, fields, "AI"),
      },
    });
    await db.aiConversation.update({ where: { id: convo.id }, data: { status: "COMPLETED", result: r } });
  } catch (e) {
    redirect(`/onboarding?step=interview&error=${aiErrorCode(e)}`);
  }
  redirect("/onboarding?step=terms");
}

// ── Manual edits (profile + terms) ──────────────────────────

export async function saveProfileDetails(formData: FormData) {
  const user = await consultant();
  const p = await ensureProfile(user.id);
  const next = {
    headline: String(formData.get("headline") ?? "").trim() || null,
    summary: String(formData.get("summary") ?? "").trim() || null,
    yearsExperience: Number(formData.get("yearsExperience")) || null,
    capabilities: splitList(formData.get("capabilities")),
    industries: splitList(formData.get("industries")),
    responsibilities: String(formData.get("responsibilities") ?? "").trim() || null,
    preferredWork: String(formData.get("preferredWork") ?? "").trim() || null,
    ambitions: String(formData.get("ambitions") ?? "").trim() || null,
    education: String(formData.get("education") ?? "").trim() || null,
    languages: splitList(formData.get("languages")),
  };
  const changed = (Object.keys(next) as (keyof typeof next)[]).filter(
    (k) => JSON.stringify(next[k]) !== JSON.stringify(p[k]),
  );
  const name = String(formData.get("name") ?? "").trim();
  if (name) await db.user.update({ where: { id: user.id }, data: { name } });
  await db.consultantProfile.update({
    where: { id: p.id },
    data: { ...next, fieldSources: withSources(p, changed, "SELF") },
  });
  const returnTo = String(formData.get("returnTo") ?? "/onboarding?step=interview");
  redirect(returnTo.startsWith("/") ? returnTo : "/onboarding");
}

export async function saveTerms(formData: FormData) {
  const user = await consultant();
  const p = await ensureProfile(user.id);
  const pattern: Record<string, DayRole> = {};
  for (const d of WEEKDAYS) {
    const v = String(formData.get(`day_${d}`) ?? "FREE") as DayRole;
    pattern[d] = DAY_ROLES.includes(v) ? v : "FREE";
  }
  const num = (k: string) => {
    const n = Number(String(formData.get(k) ?? "").replace(/\s/g, "").replace(",", "."));
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  const af = String(formData.get("availableFrom") ?? "");
  const locations = formData.getAll("locations").map(String).filter((l) => ["REMOTE", "HYBRID", "ON_SITE"].includes(l));
  const contractLength = String(formData.get("contractLength") ?? "ANY");
  const compensation = formData.get("compensation") === "CASH_AND_EQUITY" ? "CASH_AND_EQUITY" : "CASH_ONLY";
  const visibility = String(formData.get("visibility") ?? p.visibility);
  const next = {
    weekPattern: pattern,
    dayRate: num("dayRate"),
    hourlyRate: num("hourlyRate"),
    availableFrom: af ? new Date(af) : null,
    unavailableMonths: formData.getAll("unavailableMonths").map(Number).filter((m) => m >= 1 && m <= 12),
    locations: locations as ("REMOTE" | "HYBRID" | "ON_SITE")[],
    contractLength: (["UP_TO_3_MONTHS", "FROM_3_TO_6_MONTHS", "OVER_6_MONTHS", "ANY"].includes(contractLength)
      ? contractLength
      : "ANY") as "UP_TO_3_MONTHS" | "FROM_3_TO_6_MONTHS" | "OVER_6_MONTHS" | "ANY",
    compensation: compensation as "CASH_ONLY" | "CASH_AND_EQUITY",
    equityDaysPerWeek: compensation === "CASH_AND_EQUITY" ? num("equityDaysPerWeek") : null,
    visibility: (["PUBLIC", "MATCHING_ONLY", "ANONYMOUS"].includes(visibility) ? visibility : "MATCHING_ONLY") as
      | "PUBLIC"
      | "MATCHING_ONLY"
      | "ANONYMOUS",
  };
  const changed = Object.keys(next).filter(
    (k) => JSON.stringify(next[k as keyof typeof next]) !== JSON.stringify(p[k as keyof typeof p]),
  );
  await db.consultantProfile.update({
    where: { id: p.id },
    data: {
      ...next,
      dayRate: next.dayRate,
      hourlyRate: next.hourlyRate,
      fieldSources: withSources(p, changed.filter((c) => c !== "visibility"), "SELF"),
    },
  });
  const returnTo = String(formData.get("returnTo") ?? "/onboarding?step=approve");
  redirect(returnTo.startsWith("/") ? returnTo : "/onboarding");
}

// ── Step 4: approve ─────────────────────────────────────────

export async function approveProfile() {
  const user = await consultant();
  const p = await ensureProfile(user.id);
  if (!p.headline || p.capabilities.length === 0) redirect("/onboarding?step=approve&error=incomplete");
  await db.consultantProfile.update({ where: { id: p.id }, data: { status: "APPROVED", approvedAt: new Date() } });
  await audit(user.id, "profile.approved", "ConsultantProfile", p.id);
  if (user.status !== "APPROVED") {
    const admins = await platformAdmins();
    await notify(
      admins.map((a) => a.id),
      "admin.profile_ready",
      {
        da: { title: `Profil klar til gennemgang: ${user.name ?? user.email}`, body: "Konsulenten har godkendt sin profil og afventer medlemsgodkendelse." },
        en: { title: `Profile ready for review: ${user.name ?? user.email}`, body: "The consultant approved their profile and awaits membership approval." },
      },
      "/admin/members",
      { email: false },
    );
  }
  redirect(user.status === "APPROVED" ? "/profile?approved=1" : "/pending");
}

export async function unpublishProfile() {
  const user = await consultant();
  const p = await ensureProfile(user.id);
  await db.consultantProfile.update({ where: { id: p.id }, data: { status: "DRAFT" } });
  redirect("/profile");
}

// ── Certifications ──────────────────────────────────────────

export async function addCertification(formData: FormData) {
  const user = await consultant();
  const p = await ensureProfile(user.id);
  const name = String(formData.get("name") ?? "").trim();
  if (!name) redirect("/profile");
  let fileId: string | null = null;
  const file = formData.get("file");
  if (file instanceof File && file.size > 0) {
    try {
      fileId = (await storeFile(user.id, file, "CERTIFICATION")).record.id;
    } catch {
      redirect("/profile?error=file");
    }
  }
  await db.certification.create({
    data: { profileId: p.id, name, issuer: String(formData.get("issuer") ?? "").trim() || null, fileId },
  });
  if (fileId) {
    const admins = await platformAdmins();
    await notify(
      admins.map((a) => a.id),
      "admin.certification",
      {
        da: { title: "Certificering til verifikation", body: `${user.name ?? user.email}: ${name}` },
        en: { title: "Certification to verify", body: `${user.name ?? user.email}: ${name}` },
      },
      "/admin/members",
      { email: false },
    );
  }
  redirect("/profile#certifications");
}

export async function removeCertification(formData: FormData) {
  const user = await consultant();
  const p = await ensureProfile(user.id);
  await db.certification.deleteMany({ where: { id: String(formData.get("id")), profileId: p.id } });
  redirect("/profile#certifications");
}
