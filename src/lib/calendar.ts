/**
 * The consultant's next four weeks, derived from their week pattern, unavailable months,
 * calendar exceptions, active assignments and open matches. A planning view – not a booking system.
 *
 * Den faste uge er skabelonen. Undtagelser (`CalendarException`) gælder én dato og vinder over
 * både mønsteret og de utilgængelige måneder.
 */
import { db } from "./db";
import { env } from "./env";
import { weekStart } from "./billing";
import { weekPattern, WEEKDAYS, DAY_ROLES, type DayRole } from "./profile";

export type DayKind = "consulting" | "fractional" | "equity" | "free" | "open" | "off";
/** Det, en dag kan sættes til: en rolle fra den faste uge eller ikke tilgængelig. */
export type CalendarRole = DayRole | "OFF";
export const CALENDAR_ROLES: readonly CalendarRole[] = [...DAY_ROLES, "OFF"];
export function isCalendarRole(v: unknown): v is CalendarRole {
  return typeof v === "string" && (CALENDAR_ROLES as readonly string[]).includes(v);
}

export interface CalendarDay {
  date: Date;
  kind: DayKind;
  label: string | null; // client / assignment short name
  today: boolean;
  matchScore?: number;
  /** Dagens rolle efter undtagelser – det, der er valgt i redigeringen. */
  role: CalendarRole;
  /** Rollen i den faste uge (eller OFF i en utilgængelig måned). */
  patternRole: CalendarRole;
  /** Sat som undtagelse på datoen. */
  exception: boolean;
}
export interface CalendarWeek {
  start: Date;
  days: CalendarDay[];
}

function shortName(s: string) {
  return s.replace(/\s+(A\/S|ApS|I\/S|IVS|AB|AS|Ltd\.?|GmbH)$/i, "");
}

export const dateKey = (d: Date) => d.toISOString().slice(0, 10);

export interface CalendarInput {
  pattern: Record<string, DayRole>;
  unavailableMonths: number[];
  exceptions: { date: Date; role: string }[];
  cashNames: string[];
  equityName: string | null;
  matchScore: number | null;
  hasMatch: boolean;
  today: Date;
  weeks: number;
}

/** Ren beregning af kalenderen, så den kan testes uden database. */
export function buildCalendar(input: CalendarInput): CalendarWeek[] {
  const ex = new Map(input.exceptions.filter((e) => isCalendarRole(e.role)).map((e) => [dateKey(e.date), e.role as CalendarRole]));
  const todayKey = dateKey(input.today);
  const start = weekStart(input.today);
  const out: CalendarWeek[] = [];
  for (let w = 0; w < input.weeks; w++) {
    const ws = new Date(start);
    ws.setUTCDate(ws.getUTCDate() + w * 7);
    let cashSlot = 0;
    let matchShown = false;
    const days: CalendarDay[] = WEEKDAYS.map((d, i) => {
      const date = new Date(ws);
      date.setUTCDate(date.getUTCDate() + i);
      const key = dateKey(date);
      const today = key === todayKey;
      const patternRole: CalendarRole = input.unavailableMonths.includes(date.getUTCMonth() + 1) ? "OFF" : (input.pattern[d] ?? "FREE");
      const exRole = ex.get(key);
      const role = exRole ?? patternRole;
      const base = { date, today, role, patternRole, exception: exRole != null && exRole !== patternRole };
      if (role === "OFF") return { ...base, kind: "off", label: null };
      if (role === "CONSULTING" || role === "FRACTIONAL") {
        if (input.cashNames.length) {
          const label = input.cashNames[cashSlot++ % input.cashNames.length];
          return { ...base, kind: role === "FRACTIONAL" ? "fractional" : "consulting", label };
        }
        if (input.hasMatch && !matchShown) {
          matchShown = true;
          return { ...base, kind: "open", label: null, matchScore: input.matchScore ?? undefined };
        }
        return { ...base, kind: "open", label: null };
      }
      if (role === "STARTUP") return { ...base, kind: "equity", label: input.equityName };
      return { ...base, kind: "free", label: null };
    });
    out.push({ start: ws, days });
  }
  return out;
}

export async function consultantCalendar(userId: string, weeks = 4): Promise<CalendarWeek[]> {
  const today = new Date();
  const from = weekStart(today);
  const to = new Date(from);
  to.setUTCDate(to.getUTCDate() + weeks * 7);
  const [profile, team, match, exceptions] = await Promise.all([
    db.consultantProfile.findUnique({ where: { userId } }),
    db.teamMember.findMany({
      where: { userId, status: "ACCEPTED", assignment: { status: "ACTIVE" } },
      include: { assignment: { include: { clientOrg: true } } },
      orderBy: { createdAt: "asc" },
    }),
    db.match.findFirst({
      where: { consultantUserId: userId, status: { in: ["SUGGESTED", "CLIENT_INTERESTED", "CONSULTANT_INTERESTED"] } },
      orderBy: { score: "desc" },
    }),
    db.calendarException.findMany({ where: { userId, date: { gte: from, lt: to } } }),
  ]);
  const name = (t: (typeof team)[number]) => shortName(t.assignment.clientOrg?.name ?? t.assignment.title);
  const equity = team.find((t) => t.assignment.compensationType !== "CASH");
  return buildCalendar({
    pattern: profile ? weekPattern(profile) : {},
    unavailableMonths: profile?.unavailableMonths ?? [],
    exceptions,
    cashNames: team.filter((t) => t.assignment.compensationType !== "EQUITY").map(name),
    equityName: equity ? name(equity) : null,
    matchScore: match?.score ?? null,
    hasMatch: Boolean(match),
    today,
    weeks,
  });
}

/** Ugens tjek vises fredag til søndag, til næste uge er bekræftet. */
export function weekCheckDue(confirmedAt: Date | null, now = new Date()): boolean {
  const dow = now.getUTCDay(); // 0 søn, 5 fre, 6 lør
  if (dow !== 5 && dow !== 6 && dow !== 0) return false;
  const friday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - ((dow + 2) % 7)));
  return !confirmedAt || confirmedAt < friday;
}

/** Hele dage siden sidste bekræftelse (null = aldrig). */
export function daysSince(d: Date | null, now = new Date()): number | null {
  if (!d) return null;
  const a = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const b = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.max(0, Math.round((b - a) / 86400000));
}

/** Adressen, kalenderprogrammer abonnerer på. */
export function calendarFeedUrl(token: string) {
  return `${env.appUrl}/api/calendar/${token}.ics`;
}
