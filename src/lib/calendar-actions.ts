"use server";
/**
 * Ret kalenderen, hvor man ser den (Overblik): én dag, en periode som ikke tilgængelig,
 * gør en dag fast i ugen, og ugens tjek. Pris, kontrakt og synlighed ændres kun under Profil › Vilkår.
 */
import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import type { ConsultantProfile } from "@prisma/client";
import { auth } from "./auth";
import { db } from "./db";
import { weekPattern, withSources, WEEKDAYS, DAY_ROLES, type DayRole } from "./profile";
import { isCalendarRole, calendarFeedUrl, type CalendarRole } from "./calendar";

type Result = { ok: true } | { ok: false; error: "auth" | "date" | "role" | "range" };

const MAX_AHEAD_DAYS = 400;
const MAX_RANGE_DAYS = 62;

function parseDay(v: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime())) return null;
  const dow = d.getUTCDay();
  if (dow === 0 || dow === 6) return null;
  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const diff = (d.getTime() - today) / 86400000;
  if (diff < -7 || diff > MAX_AHEAD_DAYS) return null;
  return d;
}

async function profileFor() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;
  return db.consultantProfile.findUnique({ where: { userId } });
}

function patternRoleOn(p: Pick<ConsultantProfile, "weekPattern" | "unavailableMonths">, d: Date): CalendarRole {
  if (p.unavailableMonths.includes(d.getUTCMonth() + 1)) return "OFF";
  return weekPattern(p)[WEEKDAYS[d.getUTCDay() - 1]] ?? "FREE";
}

async function write(userId: string, date: Date, role: CalendarRole | null, pattern: CalendarRole) {
  if (role == null || role === pattern) {
    await db.calendarException.deleteMany({ where: { userId, date } });
  } else {
    await db.calendarException.upsert({ where: { userId_date: { userId, date } }, update: { role }, create: { userId, date, role } });
  }
}

/** Sæt én dag. `role` null nulstiller til den faste uge. */
export async function setCalendarDay(day: string, role: CalendarRole | null): Promise<Result> {
  const p = await profileFor();
  if (!p) return { ok: false, error: "auth" };
  const date = parseDay(day);
  if (!date) return { ok: false, error: "date" };
  if (role != null && !isCalendarRole(role)) return { ok: false, error: "role" };
  await write(p.userId, date, role, patternRoleOn(p, date));
  revalidatePath("/dashboard");
  return { ok: true };
}

/** Markér hverdagene fra og med `from` til og med `to` som ikke tilgængelige. */
export async function setCalendarRange(from: string, to: string): Promise<Result> {
  const p = await profileFor();
  if (!p) return { ok: false, error: "auth" };
  const a = new Date(`${from}T00:00:00.000Z`);
  const b = new Date(`${to}T00:00:00.000Z`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return { ok: false, error: "date" };
  const span = (b.getTime() - a.getTime()) / 86400000;
  if (span < 0 || span > MAX_RANGE_DAYS) return { ok: false, error: "range" };
  const days: Date[] = [];
  for (let d = new Date(a); d <= b; d.setUTCDate(d.getUTCDate() + 1)) {
    const ok = parseDay(d.toISOString().slice(0, 10));
    if (ok) days.push(ok);
  }
  if (!days.length) return { ok: false, error: "range" };
  for (const d of days) await write(p.userId, d, "OFF", patternRoleOn(p, d));
  revalidatePath("/dashboard");
  return { ok: true };
}

/** Gør dagens rolle fast for den ugedag i den faste uge, og fjern undtagelsen på datoen. */
export async function makeCalendarDayWeekly(day: string, role: DayRole): Promise<Result> {
  const p = await profileFor();
  if (!p) return { ok: false, error: "auth" };
  const date = parseDay(day);
  if (!date) return { ok: false, error: "date" };
  if (!(DAY_ROLES as readonly string[]).includes(role)) return { ok: false, error: "role" };
  const wd = WEEKDAYS[date.getUTCDay() - 1];
  await db.$transaction([
    db.consultantProfile.update({
      where: { userId: p.userId },
      data: { weekPattern: { ...weekPattern(p), [wd]: role }, fieldSources: withSources(p, ["weekPattern"], "SELF") },
    }),
    db.calendarException.deleteMany({ where: { userId: p.userId, date } }),
  ]);
  revalidatePath("/dashboard");
  revalidatePath("/profile");
  return { ok: true };
}

/** Ugens tjek: næste uge ser rigtig ud. */
export async function confirmCalendarWeek(): Promise<Result> {
  const p = await profileFor();
  if (!p) return { ok: false, error: "auth" };
  await db.consultantProfile.update({ where: { userId: p.userId }, data: { calendarConfirmedAt: new Date() } });
  revalidatePath("/dashboard");
  return { ok: true };
}

/** Slå ugens tjek til eller fra. */
export async function setWeekCheck(on: boolean): Promise<Result> {
  const p = await profileFor();
  if (!p) return { ok: false, error: "auth" };
  await db.consultantProfile.update({ where: { userId: p.userId }, data: { weekCheck: Boolean(on) } });
  revalidatePath("/dashboard");
  return { ok: true };
}

/** Kalender-abonnement: lav et link (eller et nyt, så det gamle holder op med at virke) eller stop det. */
export async function setCalendarFeed(mode: "create" | "rotate" | "stop"): Promise<{ ok: true; url: string | null } | { ok: false; error: "auth" }> {
  const p = await profileFor();
  if (!p) return { ok: false, error: "auth" };
  if (mode === "create" && p.calendarFeedToken) return { ok: true, url: calendarFeedUrl(p.calendarFeedToken) };
  const token = mode === "stop" ? null : crypto.randomBytes(24).toString("base64url");
  await db.consultantProfile.update({ where: { userId: p.userId }, data: { calendarFeedToken: token } });
  revalidatePath("/dashboard");
  return { ok: true, url: token ? calendarFeedUrl(token) : null };
}
