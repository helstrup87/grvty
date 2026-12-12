/**
 * Kalender-abonnement (iCalendar, RFC 5545): sælgerens Grvty-uge som heldagsbegivenheder,
 * som Google Kalender, Apple Kalender og Outlook kan abonnere på. Kun envejs: Grvty → kalenderen.
 * Rene funktioner, så formatet kan testes uden database.
 */
import type { DayKind } from "./calendar";

export interface FeedDay {
  date: Date; // UTC-midnat
  kind: DayKind;
  label: string | null;
}
export interface FeedEvent {
  start: Date; // første dag
  end: Date; // dagen efter sidste dag (DTEND er eksklusiv)
  kind: DayKind;
  title: string;
}

const DAY = 86400000;
const ymd = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");

/**
 * Dage → begivenheder. Fri og ledige dage udelades. Ens dage i træk slås sammen;
 * "ikke tilgængelig" også hen over en weekend, så en ferie bliver én begivenhed.
 */
export function feedEvents(days: FeedDay[], title: (d: FeedDay) => string | null): FeedEvent[] {
  const out: FeedEvent[] = [];
  const sorted = [...days].sort((a, b) => a.date.getTime() - b.date.getTime());
  for (const d of sorted) {
    if (d.kind === "free" || d.kind === "open") continue;
    const t = title(d);
    if (!t) continue;
    const last = out[out.length - 1];
    const gap = last ? (d.date.getTime() - last.end.getTime()) / DAY : Infinity;
    // Fredag → mandag giver gap 2 (lørdag og søndag springes over).
    const adjacent = gap === 0 || (d.kind === "off" && gap === 2 && d.date.getUTCDay() === 1);
    if (last && adjacent && last.title === t && last.kind === d.kind) {
      last.end = new Date(d.date.getTime() + DAY);
    } else {
      out.push({ start: d.date, end: new Date(d.date.getTime() + DAY), kind: d.kind, title: t });
    }
  }
  return out;
}

/** Escape af tekstværdier (RFC 5545 §3.3.11). */
export function icsText(s: string) {
  return s.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/([,;])/g, "\\$1");
}

/** Fold linjer over 75 oktetter (RFC 5545 §3.1) uden at splitte et UTF-8-tegn. */
export function foldLine(line: string) {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let cur = "";
  let size = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    const limit = parts.length === 0 ? 75 : 74; // fortsættelseslinjer starter med et mellemrum
    if (size + n > limit) {
      parts.push(cur);
      cur = "";
      size = 0;
    }
    cur += ch;
    size += n;
  }
  parts.push(cur);
  return parts.join("\r\n ");
}

export function buildIcs({
  name,
  events,
  now,
  uidSeed,
  description,
}: {
  name: string;
  events: FeedEvent[];
  now: Date;
  uidSeed: string;
  description: (e: FeedEvent) => string;
}) {
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Grvty//Kalender//DA",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${icsText(name)}`,
    "X-WR-TIMEZONE:Europe/Copenhagen",
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    "X-PUBLISHED-TTL:PT1H",
  ];
  for (const e of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${ymd(e.start)}-${e.kind}-${uidSeed}@grvty`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${ymd(e.start)}`,
      `DTEND;VALUE=DATE:${ymd(e.end)}`,
      `SUMMARY:${icsText(e.title)}`,
      `DESCRIPTION:${icsText(description(e))}`,
      `TRANSP:${e.kind === "equity" ? "TRANSPARENT" : "OPAQUE"}`,
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}
