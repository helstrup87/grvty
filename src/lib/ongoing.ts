/**
 * Løbende med loft (afregningsform 2, docs: kunderejser).
 * Aftalen afregnes månedligt, til den opsiges. SoW'en fastsætter et loft i timer pr. måned for hele teamet
 * og et opsigelsesvarsel i dage. Loftet er en advarsel, ikke en spærring: tid over loftet kan registreres,
 * men både sælger og køber ser, at loftet er nået, og større forbrug kræver en ændringsanmodning.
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

/** Vilkårene fra SoW-indholdet, eller null hvis prismodellen ikke er løbende. */
export function ongoingTermsOf(v: { pricingModel: string; content: unknown } | null | undefined): OngoingTerms | null {
  if (!v || v.pricingModel !== "ONGOING") return null;
  const o = (v.content as { ongoing?: Partial<OngoingTerms> } | null)?.ongoing;
  return { capHoursPerMonth: o?.capHoursPerMonth ?? null, noticeDays: o?.noticeDays ?? null };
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

/** Forbrug i timer for hele teamet i måneden for `at` (alle poster undtagen afviste). */
export async function monthUsageHours(assignmentId: string, at: Date) {
  const { from, to } = monthRange(at);
  const entries = await db.timeEntry.findMany({
    where: { assignmentId, date: { gte: from, lt: to }, status: { not: "REJECTED" } },
    select: { quantity: true, unit: true },
  });
  return entries.reduce((sum, e) => sum + toHours(Number(e.quantity), e.unit), 0);
}
