/**
 * Matching core – used for assignments and confidential search agents.
 * AI ranks anonymised candidate descriptions; a deterministic keyword fallback is used
 * when AI is not configured. Matches are recommendations – they never commit anyone.
 */
import type { ConsultantProfile, Certification } from "@prisma/client";
import { db } from "./db";
import { env } from "./env";
import { rankCandidates } from "./ai";
import { anonymisedProfileText } from "./profile";

type Profile = ConsultantProfile & { certifications: Certification[]; experiences?: { title: string; results: string[]; confirmed: boolean }[] };

export async function matchableProfiles(excludeUserIds: string[] = []) {
  return db.consultantProfile.findMany({
    where: {
      status: "APPROVED",
      user: { status: "APPROVED", deletedAt: null, id: { notIn: excludeUserIds } },
    },
    include: {
      certifications: true,
      experiences: { where: { confirmed: true }, select: { title: true, results: true, confirmed: true } },
      calendarExceptions: { where: { role: "OFF", date: { gte: new Date(), lt: new Date(Date.now() + 90 * 86400000) } }, orderBy: { date: "asc" } },
    },
    take: 200,
  });
}

function tokens(s: string) {
  return new Set(
    s
      .toLowerCase()
      .split(/[^a-zæøå0-9]+/i)
      .filter((w) => w.length > 2),
  );
}

/** Keyword-overlap fallback score (0-100). */
export function keywordScore(need: string, needCapabilities: string[], p: Profile) {
  const caps = p.capabilities.map((c) => c.toLowerCase());
  const capHits = needCapabilities.filter((c) => caps.some((x) => x.includes(c.toLowerCase()) || c.toLowerCase().includes(x))).length;
  const needTokens = tokens(need);
  const profTokens = tokens(anonymisedProfileText(p));
  let overlap = 0;
  needTokens.forEach((t) => profTokens.has(t) && overlap++);
  const capScore = needCapabilities.length ? (capHits / needCapabilities.length) * 70 : 0;
  const textScore = needTokens.size ? Math.min(30, (overlap / needTokens.size) * 60) : 0;
  return Math.round(capScore + textScore);
}

export async function rankProfiles(locale: string, need: string, needCapabilities: string[], profiles: Profile[], limit = 10) {
  if (profiles.length === 0) return [];
  if (env.aiEnabled) {
    const ranked = await rankCandidates(
      locale,
      need,
      profiles.map((p) => ({ id: p.userId, text: anonymisedProfileText(p) })),
      limit,
    );
    return ranked.map((r) => ({ userId: r.candidateId, score: r.score, rationale: r.rationale }));
  }
  return profiles
    .map((p) => ({ userId: p.userId, score: keywordScore(need, needCapabilities, p), rationale: null as string | null }))
    .filter((r) => r.score >= 20)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((r) => ({
      ...r,
      rationale: locale === "en" ? "Keyword match on capabilities (AI not configured)." : "Nøgleordsmatch på kompetencer (AI ikke konfigureret).",
    }));
}

export function needText(a: {
  title: string;
  description?: string | null;
  businessProblem?: string | null;
  expectedOutcome?: string | null;
  deliverables?: string[];
  capabilities: string[];
  durationWeeks?: number | null;
  location?: string | null;
  compensationType?: string;
  startDate?: Date | null;
}) {
  return [
    `Title: ${a.title}`,
    a.description && `Description: ${a.description}`,
    a.businessProblem && `Problem: ${a.businessProblem}`,
    a.expectedOutcome && `Outcome: ${a.expectedOutcome}`,
    a.deliverables?.length && `Deliverables: ${a.deliverables.join("; ")}`,
    a.capabilities.length && `Capabilities needed: ${a.capabilities.join(", ")}`,
    a.durationWeeks && `Duration: ${a.durationWeeks} weeks`,
    a.startDate && `Start: ${a.startDate.toISOString().slice(0, 10)}`,
    a.location && `Location: ${a.location}`,
    a.compensationType && `Compensation: ${a.compensationType}`,
  ]
    .filter(Boolean)
    .join("\n");
}

/** Identity must stay hidden until NDA + mutual opt-in for confidential needs or anonymous profiles. */
export function requiresStagedDisclosure(opts: { confidential: boolean; profileVisibility: string | null | undefined }) {
  return opts.confidential || opts.profileVisibility === "ANONYMOUS";
}

/** Det, et matchkort skal bruge om konsulenten: bekræftede roller og kommende kalenderundtagelser. */
export function matchConsultantInclude() {
  return {
    consultant: {
      include: {
        profile: {
          include: {
            experiences: { where: { confirmed: true } },
            calendarExceptions: { where: { date: { gte: new Date(Date.now() - 7 * 86400000) } } },
          },
        },
      },
    },
  } as const;
}

/** Gruppen, et match står i for køberen: efter hvad der er næste skridt. */
export const CLIENT_GROUPS = ["wants", "suggested", "yours", "mutual"] as const;
export function clientGroup(status: string): (typeof CLIENT_GROUPS)[number] | null {
  return status === "CONSULTANT_INTERESTED" ? "wants" : status === "SUGGESTED" ? "suggested" : status === "CLIENT_INTERESTED" ? "yours" : status === "MUTUAL" ? "mutual" : null;
}

/** Score faldende, kandidater uden score sidst. */
export function byScore<T extends { score: number | null; createdAt: Date }>(a: T, b: T) {
  return (b.score ?? -1) - (a.score ?? -1) || a.createdAt.getTime() - b.createdAt.getTime();
}
