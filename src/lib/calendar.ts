/**
 * The consultant's next four weeks, derived from their week pattern, unavailable months,
 * active assignments and open matches. A planning view – not a booking system.
 */
import { db } from "./db";
import { weekStart } from "./billing";
import { weekPattern, WEEKDAYS } from "./profile";

export type DayKind = "consulting" | "fractional" | "equity" | "free" | "open" | "off";
export interface CalendarDay {
  date: Date;
  kind: DayKind;
  label: string | null; // client / assignment short name
  today: boolean;
  matchScore?: number;
}
export interface CalendarWeek {
  start: Date;
  days: CalendarDay[];
}

function shortName(s: string) {
  return s.replace(/\s+(A\/S|ApS|I\/S|IVS|AB|AS|Ltd\.?|GmbH)$/i, "");
}

export async function consultantCalendar(userId: string, weeks = 4): Promise<CalendarWeek[]> {
  const [profile, team, match] = await Promise.all([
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
  ]);
  const pattern = profile ? weekPattern(profile) : {};
  const cash = team.filter((t) => t.assignment.compensationType !== "EQUITY");
  const equity = team.filter((t) => t.assignment.compensationType !== "CASH");
  const name = (t: (typeof team)[number]) => shortName(t.assignment.clientOrg?.name ?? t.assignment.title);
  const today = new Date();
  const todayKey = today.toISOString().slice(0, 10);
  const start = weekStart(today);
  const out: CalendarWeek[] = [];
  for (let w = 0; w < weeks; w++) {
    const ws = new Date(start);
    ws.setUTCDate(ws.getUTCDate() + w * 7);
    let cashSlot = 0;
    let matchShown = false;
    const days: CalendarDay[] = WEEKDAYS.map((d, i) => {
      const date = new Date(ws);
      date.setUTCDate(date.getUTCDate() + i);
      const isToday = date.toISOString().slice(0, 10) === todayKey;
      if (profile?.unavailableMonths.includes(date.getUTCMonth() + 1)) return { date, kind: "off", label: null, today: isToday };
      const role = pattern[d] ?? "FREE";
      if (role === "CONSULTING" || role === "FRACTIONAL") {
        if (cash.length) {
          const t = cash[cashSlot++ % cash.length];
          return { date, kind: role === "FRACTIONAL" ? "fractional" : "consulting", label: name(t), today: isToday };
        }
        if (match && !matchShown) {
          matchShown = true;
          return { date, kind: "open", label: null, today: isToday, matchScore: match.score ?? undefined };
        }
        return { date, kind: "open", label: null, today: isToday };
      }
      if (role === "STARTUP") return { date, kind: "equity", label: equity[0] ? name(equity[0]) : null, today: isToday };
      return { date, kind: "free", label: null, today: isToday };
    });
    out.push({ start: ws, days });
  }
  return out;
}
