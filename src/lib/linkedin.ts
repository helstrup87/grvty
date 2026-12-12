/**
 * LinkedIns dataeksport (zip med CSV-filer) læst uden AI.
 * Sælgeren henter den selv under Indstillinger › Datafortrolighed › Hent en kopi af dine data.
 */
import JSZip from "jszip";
import { cleanSkills, splitDescription } from "./cv";

/** CSV efter RFC 4180: citationstegn, "" som escape og linjeskift inde i felter. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const s = text.replace(/^﻿/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => f.trim()));
}

/** Rækker som objekter med små bogstaver i kolonnenavnene. Finder overskriften, også hvis der står noter over den. */
export function csvRecords(text: string, mustHave: string): Record<string, string>[] {
  const rows = parseCsv(text);
  const h = rows.findIndex((r) => r.some((f) => f.trim().toLowerCase() === mustHave));
  if (h < 0) return [];
  const head = rows[h].map((f) => f.trim().toLowerCase());
  return rows.slice(h + 1).map((r) => Object.fromEntries(head.map((k, i) => [k, (r[i] ?? "").trim()])));
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, maj: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, okt: 10, nov: 11, dec: 12,
};

/** "Mar 2024", "mar. 2024", "2024-03" eller "2024" → første i måneden (UTC). */
export function parseLinkedInMonth(v: string | null | undefined): Date | null {
  const s = String(v ?? "").trim().toLowerCase();
  if (!s) return null;
  let m = /^(\d{4})-(\d{1,2})/.exec(s);
  if (m) return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1));
  m = /^([a-zæøå]+)\.?\s+(\d{4})$/.exec(s);
  if (m) {
    const month = MONTHS[m[1].slice(0, 4)] ?? MONTHS[m[1].slice(0, 3)];
    if (month) return new Date(Date.UTC(Number(m[2]), month - 1, 1));
  }
  m = /^(\d{4})$/.exec(s);
  if (m) return new Date(Date.UTC(Number(m[1]), 0, 1));
  return null;
}

export type LinkedInImport = {
  name: string | null;
  headline: string | null;
  summary: string | null;
  industries: string[];
  experiences: {
    title: string;
    organisation: string | null;
    startDate: Date | null;
    endDate: Date | null;
    description: string | null;
    results: string[];
  }[];
  skills: string[];
  education: string | null;
  certifications: { name: string; issuer: string | null }[];
  languages: string[];
};

export const LINKEDIN_FILES = ["profile.csv", "positions.csv", "skills.csv", "education.csv", "certifications.csv", "languages.csv"];

/** Bygger importen fra CSV-filernes tekst, nøglet på filnavn med små bogstaver. */
export function parseLinkedInExport(files: Record<string, string>): LinkedInImport {
  const profile = files["profile.csv"] ? csvRecords(files["profile.csv"], "first name")[0] : undefined;
  const name = profile ? [profile["first name"], profile["last name"]].filter(Boolean).join(" ").trim() : "";
  const positions = files["positions.csv"] ? csvRecords(files["positions.csv"], "title") : [];
  const experiences = positions
    .filter((p) => p.title)
    .map((p) => {
      const d = splitDescription(p.description);
      return {
        title: p.title.slice(0, 160),
        organisation: (p["company name"] || "").slice(0, 160) || null,
        startDate: parseLinkedInMonth(p["started on"]),
        endDate: parseLinkedInMonth(p["finished on"]),
        description: d.description?.slice(0, 2000) ?? null,
        results: d.results,
      };
    })
    .sort((a, b) => (b.endDate?.getTime() ?? Infinity) - (a.endDate?.getTime() ?? Infinity) || (b.startDate?.getTime() ?? 0) - (a.startDate?.getTime() ?? 0))
    .slice(0, 25);
  const skills = files["skills.csv"] ? cleanSkills(csvRecords(files["skills.csv"], "name").map((r) => r.name)) : [];
  const education = files["education.csv"]
    ? csvRecords(files["education.csv"], "school name")
        .map((r) => {
          const years = [r["start date"], r["end date"]].map((y) => /\d{4}/.exec(y ?? "")?.[0]).filter(Boolean).join("–");
          return [r["degree name"], r["school name"]].filter(Boolean).join(", ") + (years ? ` (${years})` : "");
        })
        .filter(Boolean)
        .join("\n")
    : "";
  const certifications = files["certifications.csv"]
    ? csvRecords(files["certifications.csv"], "name")
        .filter((r) => r.name)
        .slice(0, 15)
        .map((r) => ({ name: r.name.slice(0, 160), issuer: (r.authority || "").slice(0, 160) || null }))
    : [];
  const languages = files["languages.csv"]
    ? cleanSkills(csvRecords(files["languages.csv"], "name").map((r) => r.name), 12)
    : [];
  return {
    name: name || null,
    headline: profile?.headline?.slice(0, 160) || null,
    summary: profile?.summary?.slice(0, 3000) || null,
    industries: profile?.industry ? [profile.industry] : [],
    experiences,
    skills,
    education: education || null,
    certifications,
    languages,
  };
}

const MAX_CSV_BYTES = 2 * 1024 * 1024;

export class NotLinkedInExportError extends Error {}

/** Læser kun de kendte CSV-filer fra zip'en. Andre filer (beskeder, forbindelser) åbnes ikke. */
export async function readLinkedInZip(data: Buffer): Promise<LinkedInImport> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(data);
  } catch {
    throw new NotLinkedInExportError();
  }
  const files: Record<string, string> = {};
  for (const entry of Object.values(zip.files)) {
    if (entry.dir) continue;
    const base = entry.name.split("/").pop()!.toLowerCase();
    if (!LINKEDIN_FILES.includes(base) || files[base]) continue;
    const size = (entry as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0;
    if (size > MAX_CSV_BYTES) continue;
    const text = await entry.async("string");
    if (text.length <= MAX_CSV_BYTES) files[base] = text;
  }
  if (!files["positions.csv"] && !files["profile.csv"]) throw new NotLinkedInExportError();
  return parseLinkedInExport(files);
}
