/**
 * Løbende med loft (afregningsform 2, docs: kunderejser).
 * Aftalen afregnes månedligt, til den opsiges. SoW'en fastsætter et loft i timer pr. måned for hele teamet
 * og et opsigelsesvarsel i dage. Loftet er en advarsel, ikke en spærring: tid over loftet kan registreres,
 * men både sælger og køber ser, at loftet er nået, og større forbrug kræver en ændringsanmodning.
 *
 * Timebank (afregningsform 3) er et klippekort: samme vilkår, men rammen er hård. Tid ud over rammen
 * kan ikke registreres; en større ramme kræver en ændringsanmodning, som køberen godkender.
 * Der faktureres månedligt for registreret tid, som ved løbende. Ingen forudbetaling.
 */
import type { RateUnit } from "@prisma/client";
import { db } from "./db";

/** Timer pr. dag, når dage regnes om til timer (samme som dagspris ÷ 7,5). */
export const HOURS_PER_DAY = 7.5;
export const DEFAULT_NOTICE_DAYS = 30;

export interface OngoingTerms {
  capHoursPerMonth: number | null;
  noticeDays: number | null;
}

/** Prismodeller med en månedlig ramme i timer og opsigelse: løbende med loft og timebank. */
export function isMonthlyFrame(pricingModel: string | null | undefined): pricingModel is "ONGOING" | "TIMEBANK" {
  return pricingModel === "ONGOING" || pricingModel === "TIMEBANK";
}

/** Vilkårene fra SoW-indholdet, eller null hvis prismodellen ikke har en månedlig ramme. `hard` er sand for timebank. */
export function ongoingTermsOf(v: { pricingModel: string; content: unknown } | null | undefined): (OngoingTerms & { hard: boolean }) | null {
  if (!v || !isMonthlyFrame(v.pricingModel)) return null;
  const o = (v.content as { ongoing?: Partial<OngoingTerms> } | null)?.ongoing;
  return { capHoursPerMonth: o?.capHoursPerMonth ?? null, noticeDays: o?.noticeDays ?? null, hard: v.pricingModel === "TIMEBANK" };
}

/** Timer tilbage af rammen (aldrig negativ). */
export function remainingHours(used: number, cap: number) {
  return Math.max(0, Math.round((cap - used) * 100) / 100);
}

/** Om en ny registrering kan være i en hård ramme. Små afrundingsfejl tolereres. */
export function fitsFrame(used: number, adding: number, cap: number) {
  return used + adding <= cap + 1e-9;
}

export function toHours(quantity: number, unit: RateUnit | string) {
  return unit === "DAY" ? quantity * HOURS_PER_DAY : unit === "HOUR" ? quantity : 0;
}

/** Første dag i måneden (UTC) for en dato, og første dag i næste måned. */
export function monthRange(d: Date) {
  const from = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
  const to = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
  return { from, to };
}

/** Sidste arbejdsdag efter opsigelse: opsigelsesdatoen plus varslet. */
export function endDateAfterNotice(givenAt: Date, noticeDays: number) {
  const d = new Date(Date.UTC(givenAt.getUTCFullYear(), givenAt.getUTCMonth(), givenAt.getUTCDate()));
  d.setUTCDate(d.getUTCDate() + Math.max(0, noticeDays));
  return d;
}

/* Brugt af den automatiske lukning (close-ended.ts). */
/** Slutdatoen er sidste arbejdsdag: opgaven lukkes tidligst dagen efter (UTC). */
export function isPastEnd(endsAt: Date | null | undefined, now: Date = new Date()) {
  if (!endsAt) return false;
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const end = Date.UTC(endsAt.getUTCFullYear(), endsAt.getUTCMonth(), endsAt.getUTCDate());
  return end < today;
}

/** Forbrug i timer for hele teamet i måneden for `at` (alle poster undtagen afviste). */
export async function monthUsageHours(assignmentId: string, at: Date) {
  const { from, to } = monthRange(at);
  const entries = await db.timeEntry.findMany({
    where: { assignmentId, date: { gte: from, lt: to }, status: { not: "REJECTED" } },
    select: { quantity: true, unit: true },
  });
  return entries.reduce((sum, e) => sum + toHours(Number(e.quantity), e.unit), 0);
}
