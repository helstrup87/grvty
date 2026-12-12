/**
 * Pasform: fire punkter, der beregnes direkte fra opgave, profil og kalender.
 * De er fakta og virker uden AI. AI'ens score og begrundelse ligger ved siden af.
 */
export type FitLevel = "ok" | "mid" | "no";

/** Grunde til et nej. Grunden deles ikke med den anden side. */
export const CLIENT_DECLINE_REASONS = ["SKILLS", "EXPERIENCE", "PRICE", "TIMING", "OTHER"] as const;
export const CONSULTANT_DECLINE_REASONS = ["PRICE", "TIMING", "TYPE", "INDUSTRY", "OTHER"] as const;
type Num = { toString(): string } | number | string | null | undefined;

const n = (v: Num) => (v == null || v === "" ? null : Number(v.toString()));
const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri"] as const;
export type FitDay = { day: (typeof WEEKDAYS)[number]; date: Date; role: string; off: boolean; work: boolean };

export type MatchNeed = {
  capabilities: string[];
  effortDays?: Num;
  durationWeeks?: number | null;
  budgetMin?: Num;
  budgetMax?: Num;
  startDate?: Date | null;
};

export type FitProfile = {
  capabilities: string[];
  weekPattern: unknown;
  dayRate?: Num;
  availableFrom?: Date | null;
  unavailableMonths: number[];
};

/** Dage om ugen, opgaven kræver: anslået arbejde fordelt over varigheden. */
export function needPerWeek(need: MatchNeed): number | null {
  const effort = n(need.effortDays);
  if (!effort || !need.durationWeeks) return null;
  return Math.min(5, Math.max(1, Math.round(effort / need.durationWeeks)));
}

/** Dagsbudget: budgettet delt med det anslåede antal dage. */
export function needDayRate(need: MatchNeed): { min: number | null; max: number } | null {
  const effort = n(need.effortDays);
  const max = n(need.budgetMax);
  if (!effort || !max) return null;
  const min = n(need.budgetMin);
  return { min: min ? Math.round(min / effort) : null, max: Math.round(max / effort) };
}

const same = (a: string, b: string) => {
  const x = a.toLowerCase().trim();
  const y = b.toLowerCase().trim();
  return x === y || (x.length > 3 && y.includes(x)) || (y.length > 3 && x.includes(y));
};

function mondayOf(d: Date) {
  const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const wd = (m.getUTCDay() + 6) % 7;
  m.setUTCDate(m.getUTCDate() - wd);
  return m;
}

export function matchFit(need: MatchNeed, p: FitProfile, exceptions: { date: Date; role: string }[] = [], now = new Date()) {
  // Kompetencer: hvor mange af opgavens krav profilen dækker
  const matched = need.capabilities.filter((c) => p.capabilities.some((x) => same(c, x)));
  const total = need.capabilities.length;
  const skillsLevel: FitLevel = total === 0 ? "mid" : matched.length / total >= 0.66 ? "ok" : matched.length > 0 ? "mid" : "no";

  // Ugen opgaven starter (eller denne uge, hvis starten er passeret), med kalenderens undtagelser
  const start = need.startDate && need.startDate > now ? need.startDate : now;
  const monday = mondayOf(start);
  const pattern = (p.weekPattern ?? {}) as Record<string, string>;
  const week: FitDay[] = WEEKDAYS.map((day, i) => {
    const date = new Date(monday.getTime() + i * 86400000);
    const ex = exceptions.find((e) => e.date.toISOString().slice(0, 10) === date.toISOString().slice(0, 10));
    const role = ex?.role ?? pattern[day] ?? "FREE";
    return { day, date, role, off: role === "OFF", work: role === "CONSULTING" || role === "FRACTIONAL" };
  });
  const have = week.filter((d) => d.work).length;
  const perWeek = needPerWeek(need);
  const hasPattern = Object.keys(pattern).length > 0;
  const timeLevel: FitLevel = !hasPattern ? "mid" : perWeek == null ? (have > 0 ? "ok" : "no") : have >= perWeek ? "ok" : have > 0 ? "mid" : "no";

  // Pris: dagspris mod dagsbudget
  const rate = n(p.dayRate);
  const budget = needDayRate(need);
  const rateLevel: FitLevel = rate == null || !budget ? "mid" : rate <= budget.max ? "ok" : rate <= budget.max * 1.1 ? "mid" : "no";
  const upper = rate != null && budget ? rate <= budget.max && rate > budget.max * 0.9 : false;

  // Start: ledig fra og måneder, sælgeren ikke kan
  const needStart = need.startDate ?? now;
  const from = p.availableFrom && p.availableFrom > now ? p.availableFrom : null;
  const lateDays = from ? Math.ceil((from.getTime() - needStart.getTime()) / 86400000) : 0;
  const blockedMonth = p.unavailableMonths.includes(needStart.getUTCMonth() + 1);
  const startLevel: FitLevel = blockedMonth || lateDays > 45 ? "no" : lateDays > 14 ? "mid" : "ok";

  return {
    skills: { level: skillsLevel, matched, total },
    time: { level: timeLevel, need: perWeek, have, hasPattern, off: week.filter((d) => d.off).length },
    rate: { level: rateLevel, rate, budget, upper },
    start: { level: startLevel, from, blockedMonth, needStart: need.startDate ?? null },
    week,
  };
}
export type MatchFit = ReturnType<typeof matchFit>;
