"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getLocale } from "next-intl/server";
import mammoth from "mammoth";
import type { ConsultantProfile, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { MAX_UPLOAD_BYTES, storeFile } from "@/lib/storage";
import { AiRefusalError, AiUnavailableError, analyseCv, draftProfileIntro } from "@/lib/ai";
import { ensureProfile, splitList, withSources, WEEKDAYS, DAY_ROLES, type DayRole } from "@/lib/profile";
import {
  approveChecklist,
  cleanSkills,
  cvDraft,
  MAX_TOP_SKILLS,
  parseMonth,
  withoutDraft,
  type CvDraft,
} from "@/lib/cv";
import { NotLinkedInExportError, readLinkedInZip, type LinkedInImport } from "@/lib/linkedin";
import { audit } from "@/lib/audit";
import { notify, platformAdmins } from "@/lib/notify";

async function consultant() {
  // Alle kan blive sælger: køberkonti starter her via "Bliv også sælger".
  return requireUser({ allowPending: true });
}

function aiErrorCode(e: unknown) {
  if (e instanceof AiUnavailableError) return "ai-disabled";
  if (e instanceof AiRefusalError) return "ai-refused";
  console.error("[ai]", e);
  return "ai-failed";
}

const CV = "/onboarding?step=cv";
const json = (v: CvDraft) => v as Prisma.InputJsonValue;
const text = (f: FormData, k: string, max = 4000) => String(f.get(k) ?? "").trim().slice(0, max) || null;

async function addCertifications(profileId: string, certs: { name: string; issuer: string | null }[]) {
  const existing = new Set(
    (await db.certification.findMany({ where: { profileId }, select: { name: true } })).map((c) => c.name.toLowerCase()),
  );
  for (const c of certs.slice(0, 15)) {
    if (!c.name.trim() || existing.has(c.name.toLowerCase())) continue;
    existing.add(c.name.toLowerCase());
    await db.certification.create({ data: { profileId, name: c.name.slice(0, 160), issuer: c.issuer || null } });
  }
}

// ── Start: CV, LinkedIn-PDF, LinkedIn-zip eller indsat tekst ──

function isZip(file: File, head: Buffer) {
  return /\.zip$/i.test(file.name) || file.type.includes("zip") || (head[0] === 0x50 && head[1] === 0x4b);
}

export async function uploadCv(formData: FormData) {
  const user = await consultant();
  const file = formData.get("cv");
  if (!(file instanceof File) || file.size === 0) redirect("/onboarding?step=start&error=file");
  if (file.size > MAX_UPLOAD_BYTES) redirect("/onboarding?step=start&error=file");
  const profile = await ensureProfile(user.id);
  const head = Buffer.from(await file.slice(0, 4).arrayBuffer());
  if (isZip(file, head) && file.type !== "application/vnd.openxmlformats-officedocument.wordprocessingml.document" && !/\.docx$/i.test(file.name)) {
    // LinkedIns dataeksport læses i hukommelsen og gemmes ikke: den rummer også beskeder og forbindelser.
    let data: LinkedInImport;
    try {
      data = await readLinkedInZip(Buffer.from(await file.arrayBuffer()));
    } catch (e) {
      if (!(e instanceof NotLinkedInExportError)) console.error("[linkedin]", e);
      redirect("/onboarding?step=start&error=zip");
    }
    await applyLinkedIn(user.id, user.name, profile, data);
    await audit(user.id, "profile.linkedin_imported", "ConsultantProfile", profile.id);
    redirect(`${CV}&found=${data.experiences.length}-${data.skills.length}&via=linkedin`);
  }
  let stored;
  try {
    stored = await storeFile(user.id, file, "CV");
  } catch {
    redirect("/onboarding?step=start&error=file");
  }
  await db.consultantProfile.update({ where: { id: profile.id }, data: { cvFileId: stored.record.id } });
  await audit(user.id, "profile.cv_uploaded", "ConsultantProfile", profile.id);
  let cvText: string | undefined;
  if (file.type !== "application/pdf") {
    try {
      cvText = (await mammoth.extractRawText({ buffer: stored.data })).value;
    } catch {
      redirect("/onboarding?step=start&error=file");
    }
  }
  await analyse(user.id, user.name, profile, { data: stored.data, mimeType: file.type, text: cvText });
}

export async function pasteCv(formData: FormData) {
  const user = await consultant();
  const pasted = String(formData.get("text") ?? "").trim().slice(0, 60000);
  if (pasted.length < 80) redirect("/onboarding?step=start&paste=1&error=short");
  const profile = await ensureProfile(user.id);
  await analyse(user.id, user.name, profile, { data: Buffer.alloc(0), mimeType: "text/plain", text: pasted });
}

/** AI læser CV'et. Alt lander som udkast, som sælgeren bekræfter i "Dit CV". */
async function analyse(
  userId: string,
  userName: string | null,
  profile: ConsultantProfile,
  input: { data: Buffer; mimeType: string; text?: string },
) {
  let found = "0-0";
  try {
    const cv = await analyseCv(input, await getLocale());
    const known = new Set(profile.capabilities.map((c) => c.toLowerCase()));
    const skills = cleanSkills(cv.capabilities).filter((s) => !known.has(s.toLowerCase()));
    const draft: CvDraft = {
      ...cvDraft(profile),
      headline: cv.headline || undefined,
      summary: cv.summary || undefined,
      responsibilities: cv.responsibilities || undefined,
      yearsExperience: cv.yearsExperience || undefined,
      industries: cv.industries.length ? cleanSkills(cv.industries, 12) : undefined,
      education: cv.education || undefined,
      languages: cv.languages.length ? cleanSkills(cv.languages, 12) : undefined,
      skills,
    };
    const roles = cv.experiences.filter((e) => e.title.trim()).slice(0, 12);
    await db.$transaction(async (tx) => {
      await tx.consultantProfile.update({ where: { id: profile.id }, data: { cvDraft: json(draft) } });
      // Et nyt CV erstatter tidligere ubekræftede AI-roller; bekræftede roller røres ikke.
      await tx.profileExperience.deleteMany({ where: { profileId: profile.id, source: "AI", confirmed: false } });
      for (const [i, e] of roles.entries()) {
        await tx.profileExperience.create({
          data: {
            profileId: profile.id,
            title: e.title.slice(0, 160),
            organisation: e.organisation.slice(0, 160) || null,
            startDate: parseMonth(e.start),
            endDate: parseMonth(e.end),
            description: e.description.slice(0, 2000) || null,
            results: e.results.map((r) => r.slice(0, 300)).slice(0, 4),
            source: "AI",
            confirmed: false,
            sortOrder: i,
          },
        });
      }
      if (cv.name && !userName) await tx.user.update({ where: { id: userId }, data: { name: cv.name.slice(0, 120) } });
    });
    await addCertifications(profile.id, cv.certifications.map((c) => ({ name: c.name, issuer: c.issuer || null })));
    found = `${roles.length}-${skills.length}`;
  } catch (e) {
    redirect(`${CV}&error=${aiErrorCode(e)}`);
  }
  redirect(`${CV}&found=${found}`);
}

/** LinkedIn-data er sælgerens egne oplysninger: de skrives direkte og tæller som bekræftede. */
async function applyLinkedIn(userId: string, userName: string | null, p: ConsultantProfile, d: LinkedInImport) {
  const data: Prisma.ConsultantProfileUpdateInput = {};
  if (d.headline) data.headline = d.headline;
  if (d.summary) data.summary = d.summary;
  if (d.education) data.education = d.education;
  if (d.industries.length) data.industries = cleanSkills([...p.industries, ...d.industries], 12);
  if (d.languages.length) data.languages = cleanSkills([...p.languages, ...d.languages], 12);
  if (d.skills.length) data.capabilities = cleanSkills([...p.capabilities, ...d.skills]);
  const fields = Object.keys(data);
  const draftKeys = (["headline", "summary", "education"] as const).filter((k) => k in data);
  const draft = cvDraft(p);
  if (draft.skills?.length) {
    const have = new Set([...p.capabilities, ...d.skills].map((s) => s.toLowerCase()));
    draft.skills = draft.skills.filter((s) => !have.has(s.toLowerCase()));
  }
  await db.$transaction(async (tx) => {
    await tx.consultantProfile.update({
      where: { id: p.id },
      data: { ...data, cvDraft: json(withoutDraft(draft, draftKeys)), fieldSources: withSources(p, fields, "SELF") },
    });
    // En ny eksport erstatter den forrige import; roller, sælgeren selv har skrevet, bliver.
    await tx.profileExperience.deleteMany({ where: { profileId: p.id, source: "LINKEDIN" } });
    for (const [i, e] of d.experiences.entries()) {
      await tx.profileExperience.create({ data: { profileId: p.id, ...e, source: "LINKEDIN", confirmed: true, sortOrder: i } });
    }
    if (d.name && !userName) await tx.user.update({ where: { id: userId }, data: { name: d.name.slice(0, 120) } });
  });
  await addCertifications(p.id, d.certifications);
}

// ── Dit CV: overskrift og resumé ────────────────────────────

export async function saveIntro(formData: FormData) {
  const user = await consultant();
  const p = await ensureProfile(user.id);
  const name = text(formData, "name", 120);
  if (name) await db.user.update({ where: { id: user.id }, data: { name } });
  await db.consultantProfile.update({
    where: { id: p.id },
    data: {
      headline: text(formData, "headline", 120),
      summary: text(formData, "summary", 3000),
      cvDraft: json(withoutDraft(cvDraft(p), ["headline", "summary"])),
      fieldSources: withSources(p, ["headline", "summary"], "SELF"),
    },
  });
  redirect(`${CV}#intro`);
}

export async function rewriteIntro() {
  const user = await consultant();
  const p = await ensureProfile(user.id);
  const roles = await db.profileExperience.findMany({ where: { profileId: p.id, confirmed: true }, orderBy: { startDate: "desc" } });
  const context = [
    p.headline && `Current headline: ${p.headline}`,
    p.summary && `Current summary: ${p.summary}`,
    p.yearsExperience && `Years of experience: ${p.yearsExperience}`,
    p.capabilities.length && `Skills: ${p.capabilities.join(", ")}`,
    p.industries.length && `Industries: ${p.industries.join(", ")}`,
    p.preferredWork && `Wants to work on: ${p.preferredWork}`,
    ...roles.map((r) => `Role: ${r.title}${r.organisation ? ` at ${r.organisation}` : ""}${r.results.length ? `. Results: ${r.results.join("; ")}` : ""}`),
  ]
    .filter(Boolean)
    .join("\n");
  try {
    const r = await draftProfileIntro(await getLocale(), context);
    await db.consultantProfile.update({
      where: { id: p.id },
      data: { cvDraft: json({ ...cvDraft(p), headline: r.headline || undefined, summary: r.summary || undefined }) },
    });
  } catch (e) {
    redirect(`${CV}&error=${aiErrorCode(e)}#intro`);
  }
  redirect(`${CV}#intro`);
}

const DRAFT_KEYS: (keyof CvDraft)[] = ["headline", "summary", "responsibilities", "yearsExperience", "industries", "education", "languages", "skills"];

/** Afvis et AI-forslag (eller flere, kommasepareret). */
export async function dismissDraft(formData: FormData) {
  const user = await consultant();
  const p = await ensureProfile(user.id);
  const keys = String(formData.get("keys") ?? "")
    .split(",")
    .filter((k): k is keyof CvDraft => (DRAFT_KEYS as string[]).includes(k));
  await db.consultantProfile.update({ where: { id: p.id }, data: { cvDraft: json(withoutDraft(cvDraft(p), keys)) } });
  redirect(`${CV}${String(formData.get("anchor") ?? "")}`);
}

// ── Dit CV: erfaring ────────────────────────────────────────

async function ownExperience(formData: FormData) {
  const user = await consultant();
  const p = await ensureProfile(user.id);
  const id = String(formData.get("id") ?? "");
  const exp = id ? await db.profileExperience.findFirst({ where: { id, profileId: p.id } }) : null;
  return { p, exp };
}

/** Gem er også at bekræfte: rollen kan derefter ses af køberen. */
export async function saveExperience(formData: FormData) {
  const { p, exp } = await ownExperience(formData);
  const title = text(formData, "title", 160);
  if (!title) redirect(`${CV}&error=role#experience`);
  const current = formData.get("current") === "on";
  const data = {
    title,
    organisation: text(formData, "organisation", 160),
    startDate: parseMonth(String(formData.get("start") ?? "")),
    endDate: current ? null : parseMonth(String(formData.get("end") ?? "")),
    description: text(formData, "description", 2000),
    results: String(formData.get("results") ?? "")
      .split(/\r?\n/)
      .map((r) => r.replace(/^\s*[•*-]\s*/, "").trim().slice(0, 300))
      .filter(Boolean)
      .slice(0, 8),
    isCase: formData.get("isCase") === "on",
    confirmed: true,
  };
  // En rettet rolle er sælgerens egen: den overlever en ny LinkedIn-import eller et nyt CV.
  if (exp) await db.profileExperience.update({ where: { id: exp.id }, data: { ...data, source: "SELF" } });
  else await db.profileExperience.create({ data: { ...data, profileId: p.id, source: "SELF" } });
  redirect(`${CV}#experience`);
}

export async function confirmExperience(formData: FormData) {
  const { p, exp } = await ownExperience(formData);
  if (exp) await db.profileExperience.update({ where: { id: exp.id }, data: { confirmed: true } });
  else if (formData.get("all") === "1") await db.profileExperience.updateMany({ where: { profileId: p.id }, data: { confirmed: true } });
  redirect(`${CV}#experience`);
}

export async function deleteExperience(formData: FormData) {
  const { exp } = await ownExperience(formData);
  if (exp) await db.profileExperience.delete({ where: { id: exp.id } });
  redirect(`${CV}#experience`);
}

export async function addExperienceResult(formData: FormData) {
  const { exp } = await ownExperience(formData);
  const result = text(formData, "result", 300);
  if (exp && result) {
    await db.profileExperience.update({ where: { id: exp.id }, data: { results: [...exp.results, result].slice(0, 8), confirmed: true } });
  }
  redirect(`${CV}#experience`);
}

// ── Dit CV: kompetencer ─────────────────────────────────────

export async function saveSkills(input: { skills: string[]; top: string[]; suggestions: string[] }) {
  const user = await consultant();
  const p = await ensureProfile(user.id);
  const skills = cleanSkills(Array.isArray(input.skills) ? input.skills.map(String) : []);
  const lower = new Set(skills.map((s) => s.toLowerCase()));
  const top = cleanSkills(Array.isArray(input.top) ? input.top.map(String) : [], MAX_TOP_SKILLS).filter((s) => skills.includes(s));
  const suggestions = cleanSkills(Array.isArray(input.suggestions) ? input.suggestions.map(String) : []).filter(
    (s) => !lower.has(s.toLowerCase()),
  );
  // Forslag kan kun fjernes eller flyttes over, aldrig tilføjes herfra.
  const allowed = new Set((cvDraft(p).skills ?? []).map((s) => s.toLowerCase()));
  await db.consultantProfile.update({
    where: { id: p.id },
    data: {
      capabilities: skills,
      topSkills: top,
      cvDraft: json({ ...cvDraft(p), skills: suggestions.filter((s) => allowed.has(s.toLowerCase())) }),
      fieldSources: withSources(p, ["capabilities"], "SELF"),
    },
  });
  revalidatePath("/onboarding");
}

// ── Dit CV: brancher, uddannelse, sprog og retning ──────────

export async function saveBackground(formData: FormData) {
  const user = await consultant();
  const p = await ensureProfile(user.id);
  const years = Number(formData.get("yearsExperience"));
  await db.consultantProfile.update({
    where: { id: p.id },
    data: {
      yearsExperience: Number.isInteger(years) && years > 0 && years < 70 ? years : null,
      industries: cleanSkills(splitList(formData.get("industries")), 12),
      education: text(formData, "education", 2000),
      languages: cleanSkills(splitList(formData.get("languages")), 12),
      responsibilities: text(formData, "responsibilities", 2000),
      cvDraft: json(withoutDraft(cvDraft(p), ["yearsExperience", "industries", "education", "languages", "responsibilities"])),
      fieldSources: withSources(p, ["yearsExperience", "industries", "education", "languages", "responsibilities"], "SELF"),
    },
  });
  redirect(`${CV}#background`);
}

export async function saveDirection(formData: FormData) {
  const user = await consultant();
  const p = await ensureProfile(user.id);
  await db.consultantProfile.update({
    where: { id: p.id },
    data: {
      preferredWork: text(formData, "preferredWork", 2000),
      ambitions: text(formData, "ambitions", 2000),
      fieldSources: withSources(p, ["preferredWork", "ambitions"], "SELF"),
    },
  });
  redirect(`${CV}#direction`);
}

// ── Vilkår ──────────────────────────────────────────────────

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

// ── Godkend ─────────────────────────────────────────────────

export async function approveProfile() {
  const user = await consultant();
  const p = await ensureProfile(user.id);
  const roles = await db.profileExperience.findMany({ where: { profileId: p.id }, select: { confirmed: true, results: true, isCase: true } });
  if (!approveChecklist(p, roles).ready) redirect("/onboarding?step=approve&error=incomplete");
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
