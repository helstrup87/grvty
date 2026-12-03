import { getTranslations } from "next-intl/server";
import type { ConsultantProfile } from "@prisma/client";
import { db } from "@/lib/db";
import { weekPattern, WEEKDAYS } from "@/lib/profile";
import { TermsEditor, type Opportunity, type TermsInitial } from "./terms-editor";

/** Loads open opportunities and the typical price band for the terms editor. */
export async function TermsEditorServer({ profile, returnTo, backHref, submit }: { profile: ConsultantProfile; returnTo: string; backHref?: string; submit: "next" | "save" }) {
  const t = await getTranslations("terms");
  const [open, rates] = await Promise.all([
    db.assignment.findMany({
      where: { status: "OPEN", visibility: "OPEN" },
      select: { id: true, title: true, effortDays: true, durationWeeks: true, location: true, compensationType: true, budgetMax: true },
      orderBy: { createdAt: "desc" },
      take: 12,
    }),
    db.consultantProfile.findMany({ where: { status: "APPROVED", dayRate: { not: null } }, select: { dayRate: true } }),
  ]);
  const sorted = rates.map((r) => Number(r.dayRate)).sort((a, b) => a - b);
  const q = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
  const band = sorted.length >= 3 ? { low: q(0.25), high: q(0.75) } : null;
  const wp = weekPattern(profile);
  const initial: TermsInitial = {
    week: Object.fromEntries(WEEKDAYS.map((d) => [d, wp[d] ?? "FREE"])),
    dayRate: profile.dayRate ? Number(profile.dayRate) : null,
    availableFrom: profile.availableFrom?.toISOString().slice(0, 10) ?? "",
    unavailableMonths: profile.unavailableMonths,
    contractLength: profile.contractLength,
    locations: profile.locations,
    compensation: profile.compensation,
    visibility: profile.visibility,
  };
  const opportunities: Opportunity[] = open.map((a) => {
    const effort = a.effortDays ? Number(a.effortDays) : null;
    return {
      id: a.id,
      title: a.title,
      daysPerWeek: effort && a.durationWeeks ? Math.max(1, Math.min(5, Math.round(effort / a.durationWeeks))) : null,
      durationWeeks: a.durationWeeks,
      location: a.location,
      compensation: a.compensationType,
      budgetPerDay: effort && a.budgetMax ? Math.round(Number(a.budgetMax) / effort) : null,
    };
  });
  return (
    <TermsEditor
      initial={initial}
      opportunities={opportunities}
      band={band}
      returnTo={returnTo}
      backHref={backHref}
      submitLabel={submit === "next" ? t("saveNext") : t("save")}
    />
  );
}
