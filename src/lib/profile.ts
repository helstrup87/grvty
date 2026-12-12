import crypto from "node:crypto";
import type { ConsultantProfile, Prisma } from "@prisma/client";
import { db } from "./db";

export type Provenance = "VERIFIED" | "AI" | "SELF";
export type FieldSources = Record<string, Provenance>;

export const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri"] as const;
export const DAY_ROLES = ["CONSULTING", "FRACTIONAL", "STARTUP", "FREE"] as const;
export type DayRole = (typeof DAY_ROLES)[number];

async function uniqueAlias(): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const alias = `A-${crypto.randomInt(100, 9999)}`;
    if (!(await db.consultantProfile.findUnique({ where: { anonymousAlias: alias } }))) return alias;
  }
  return `A-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

export async function ensureProfile(userId: string): Promise<ConsultantProfile> {
  const existing = await db.consultantProfile.findUnique({ where: { userId } });
  if (existing) return existing;
  // upsert: concurrent requests may try to create the profile at the same time
  return db.consultantProfile.upsert({
    where: { userId },
    update: {},
    create: { userId, anonymousAlias: await uniqueAlias() },
  });
}

export function sources(p: Pick<ConsultantProfile, "fieldSources">): FieldSources {
  return (p.fieldSources ?? {}) as FieldSources;
}

export function withSources(p: ConsultantProfile, fields: string[], source: Provenance): Prisma.InputJsonValue {
  const s = { ...sources(p) };
  for (const f of fields) s[f] = source;
  return s;
}

export function weekPattern(p: Pick<ConsultantProfile, "weekPattern">): Record<string, DayRole> {
  return (p.weekPattern ?? {}) as Record<string, DayRole>;
}

/**
 * Anonymised description used for AI matching and for anonymous display.
 * Never contains name, e-mail or employer names typed by the user in the summary.
 */
export function anonymisedProfileText(
  p: ConsultantProfile & {
    certifications?: { name: string; verified: boolean }[];
    calendarExceptions?: { date: Date; role: string }[];
    experiences?: { title: string; results: string[]; confirmed: boolean }[];
  },
) {
  const wp = weekPattern(p);
  // Kommende dage, hvor sælgeren har meldt sig ikke tilgængelig (kalenderundtagelser).
  const offDays = (p.calendarExceptions ?? [])
    .filter((e) => e.role === "OFF")
    .map((e) => e.date.toISOString().slice(0, 10))
    .sort()
    .slice(0, 20);
  const consultingDays = Object.values(wp).filter((d) => d === "CONSULTING" || d === "FRACTIONAL").length;
  return [
    p.headline && `Headline: ${p.headline}`,
    p.yearsExperience != null && `Experience: ${p.yearsExperience} years`,
    p.capabilities.length && `Capabilities: ${p.capabilities.join(", ")}`,
    // Bekræftede roller uden arbejdsgivernavne (anonymiseret); AI-udkast indgår ikke.
    ...(p.experiences ?? [])
      .filter((e) => e.confirmed)
      .slice(0, 8)
      .map((e) => `Role: ${e.title}${e.results.length ? `. Results: ${e.results.slice(0, 3).join("; ")}` : ""}`),
    p.industries.length && `Industries: ${p.industries.join(", ")}`,
    p.responsibilities && `Responsibilities: ${p.responsibilities}`,
    p.preferredWork && `Preferred work: ${p.preferredWork}`,
    p.ambitions && `Ambitions: ${p.ambitions}`,
    p.certifications?.length && `Certifications: ${p.certifications.map((c) => c.name + (c.verified ? " (verified)" : "")).join(", ")}`,
    `Availability: ${consultingDays || "?"} days/week for consulting${p.availableFrom ? `, from ${p.availableFrom.toISOString().slice(0, 10)}` : ""}${p.unavailableMonths.length ? `, not available in months ${p.unavailableMonths.join(",")}` : ""}`,
    offDays.length && `Not available on: ${offDays.join(", ")}`,
    p.dayRate && `Day rate: ${p.dayRate} ${p.currency}`,
    p.hourlyRate && `Hourly rate: ${p.hourlyRate} ${p.currency}`,
    p.locations.length && `Locations: ${p.locations.join(", ")}`,
    `Compensation: ${p.compensation}${p.equityDaysPerWeek ? ` (equity ${p.equityDaysPerWeek} day/week)` : ""}`,
    `Contract length: ${p.contractLength}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function splitList(v: FormDataEntryValue | null): string[] {
  return String(v ?? "")
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 40);
}
