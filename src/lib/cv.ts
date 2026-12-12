/**
 * CV-byggeren: rene funktioner til AI-udkast, styrkemåler og godkendelsestjek.
 *
 * AI-forslag gemmes i `cvDraft` og bliver først rigtige profildata, når sælgeren
 * bekræfter dem. Udkast vises aldrig for andre og indgår ikke i matching.
 */
import type { ConsultantProfile, ProfileExperience } from "@prisma/client";
import { weekPattern } from "./profile";

export type CvDraft = {
  headline?: string;
  summary?: string;
  responsibilities?: string;
  yearsExperience?: number;
  industries?: string[];
  education?: string;
  languages?: string[];
  skills?: string[];
};

export const MAX_TOP_SKILLS = 5;
export const MAX_SKILLS = 40;

export function cvDraft(p: Pick<ConsultantProfile, "cvDraft">): CvDraft {
  const d = p.cvDraft;
  return d && typeof d === "object" && !Array.isArray(d) ? (d as CvDraft) : {};
}

/** Udkastet uden de nøgler, der er bekræftet/afvist. */
export function withoutDraft(draft: CvDraft, keys: (keyof CvDraft)[]): CvDraft {
  const next = { ...draft };
  for (const k of keys) delete next[k];
  return next;
}

export function hasDraft(draft: CvDraft) {
  return Object.values(draft).some((v) => (Array.isArray(v) ? v.length > 0 : v != null && v !== ""));
}

type ExperienceLike = Pick<ProfileExperience, "confirmed" | "results" | "isCase">;
type ProfileLike = Pick<
  ConsultantProfile,
  "headline" | "summary" | "capabilities" | "topSkills" | "cvDraft" | "dayRate" | "hourlyRate" | "weekPattern"
>;

/** Kompetencer i den rækkefølge, køberen ser dem: top 5 først. */
export function orderedSkills(p: Pick<ConsultantProfile, "capabilities" | "topSkills">) {
  const top = p.topSkills.filter((s) => p.capabilities.includes(s)).slice(0, MAX_TOP_SKILLS);
  return { top, rest: p.capabilities.filter((s) => !top.includes(s)) };
}

export const STRENGTH_KEYS = ["headline", "summary", "roles", "results", "skills", "top"] as const;
export type StrengthKey = (typeof STRENGTH_KEYS)[number];

/** Styrkemåleren: seks kriterier, som hver især gør profilen lettere at finde og vælge. */
export function cvStrength(p: ProfileLike, experiences: ExperienceLike[]) {
  const draft = cvDraft(p);
  const confirmed = experiences.filter((e) => e.confirmed);
  const done: Record<StrengthKey, boolean> = {
    headline: Boolean(p.headline?.trim()) && !draft.headline,
    summary: (p.summary?.trim().length ?? 0) >= 120 && !draft.summary,
    roles: confirmed.length >= 2,
    results: confirmed.length > 0 && confirmed.every((e) => e.results.length > 0),
    skills: p.capabilities.length >= 5 && !(draft.skills?.length),
    top: orderedSkills(p).top.length >= 3,
  };
  const items = STRENGTH_KEYS.map((key) => ({ key, done: done[key] }));
  const score = items.filter((i) => i.done).length;
  return { items, score, total: items.length, next: items.find((i) => !i.done)?.key ?? null };
}

export const APPROVE_KEYS = ["profile", "role", "skills", "terms"] as const;
export type ApproveKey = (typeof APPROVE_KEYS)[number];

/** Det, der skal være på plads, før profilen kan godkendes og blive synlig. */
export function approveChecklist(p: ProfileLike, experiences: ExperienceLike[]) {
  const draft = cvDraft(p);
  const days = Object.values(weekPattern(p)).filter((r) => r !== "FREE").length;
  const done: Record<ApproveKey, boolean> = {
    profile: Boolean(p.headline?.trim() && p.summary?.trim()) && !draft.headline && !draft.summary,
    role: experiences.some((e) => e.confirmed),
    skills: p.capabilities.length >= 3,
    terms: Boolean(p.dayRate || p.hourlyRate) && days > 0,
  };
  const items = APPROVE_KEYS.map((key) => ({ key, done: done[key] }));
  return { items, ready: items.every((i) => i.done) };
}

/** "2024-03" → Date (UTC, første i måneden). */
export function parseMonth(v: string | null | undefined): Date | null {
  const m = /^(\d{4})-(\d{2})$/.exec(String(v ?? "").trim());
  if (!m) return null;
  const month = Number(m[2]);
  if (month < 1 || month > 12) return null;
  return new Date(Date.UTC(Number(m[1]), month - 1, 1));
}

export function monthValue(d: Date | null | undefined) {
  return d ? d.toISOString().slice(0, 7) : "";
}

/** Rensede, unikke kompetencer (bevarer første stavemåde). */
export function cleanSkills(list: string[], max = MAX_SKILLS) {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list) {
    const s = raw.trim().replace(/\s+/g, " ").slice(0, 60);
    const k = s.toLowerCase();
    if (!s || seen.has(k)) continue;
    seen.add(k);
    out.push(s);
    if (out.length >= max) break;
  }
  return out;
}

/** Linjer, der starter med punkttegn, bliver til resultater; resten er beskrivelse. */
export function splitDescription(text: string | null | undefined) {
  const results: string[] = [];
  const rest: string[] = [];
  for (const line of String(text ?? "").split(/\r?\n/)) {
    const m = /^\s*(?:[•●▪◦‣*–-]|\d+[.)])\s+(.+)$/.exec(line);
    if (m) results.push(m[1].trim());
    else if (line.trim()) rest.push(line.trim());
  }
  return { description: rest.join("\n") || null, results: results.slice(0, 8) };
}
