import { getTranslations, getLocale } from "next-intl/server";
import type { CalendarDay, CalendarWeek } from "@/lib/calendar";
import { dateKey } from "@/lib/calendar";
import { weekLabel } from "@/lib/next-steps";
import { CalendarEditor, type EditorWeek } from "./calendar-editor";

type T = Awaited<ReturnType<typeof getTranslations<"ds">>>;

/** Teksten på en dagflise (`short` til de smalle fliser på mobil). Delt mellem kalenderen og ugestriben på mobil. */
export function dayText(d: CalendarDay, t: T, short = false) {
  if (d.kind === "open") return d.matchScore ? t(short ? "cal.openMatchShort" : "cal.openMatch", { score: d.matchScore }) : t("cal.open");
  if (short && d.kind === "equity" && !d.label) return t("cal.equityShort");
  if (d.kind === "off") return t(short ? "cal.offShort" : "cal.off");
  if (d.kind === "free") return t("cal.free");
  return d.label ?? t(`cal.${d.kind}`);
}

/** Gør kalenderen klar til den klikbare redigering (datoer som tekst, tekster oversat). */
export async function editorWeeks(weeks: CalendarWeek[]): Promise<EditorWeek[]> {
  const t = await getTranslations("ds");
  const locale = await getLocale();
  return weeks.map((w) => ({
    key: dateKey(w.start),
    label: weekLabel(w.start, locale),
    days: w.days.map((d) => ({
      key: dateKey(d.date),
      kind: d.kind,
      role: d.role,
      patternRole: d.patternRole,
      exception: d.exception,
      today: d.today,
      text: dayText(d, t),
      short: dayText(d, t, true),
      head: `${d.date.toLocaleDateString(locale, { weekday: "short", timeZone: "UTC" }).replace(".", "")} ${d.date.getUTCDate()}`,
      long: d.date.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }),
      weekday: d.date.toLocaleDateString(locale, { weekday: "long", timeZone: "UTC" }),
    })),
  }));
}

export interface CalendarEditProps {
  initialDay?: string;
  confirmedDays: number | null;
  weekCheck: boolean;
  hasClients: boolean;
  feedUrl: string | null;
}

/** Signature: the 4-week calendar of day tiles (DESIGN.md › Components). Dagene trykkes på og rettes direkte. */
export async function WeekCalendar({ weeks, ...edit }: { weeks: CalendarWeek[] } & CalendarEditProps) {
  const t = await getTranslations("ds");
  const tp = await getTranslations("profile");
  const days = ["mon", "tue", "wed", "thu", "fri"] as const;
  return (
    <div>
      <CalendarEditor variant="grid" weeks={await editorWeeks(weeks)} dayHeads={days.map((d) => tp(`days.${d}`))} {...edit} />
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-ink-4">
        <span><i className="day-consulting mr-1.5 inline-block h-2.5 w-2.5 rounded-[3px] align-[-1px]" />{t("cal.consulting")}</span>
        <span><i className="day-fractional mr-1.5 inline-block h-2.5 w-2.5 rounded-[3px] border align-[-1px]" />{t("cal.fractional")}</span>
        <span><i className="day-equity mr-1.5 inline-block h-2.5 w-2.5 rounded-[3px] border align-[-1px]" />{t("cal.equity")}</span>
        <span><i className="day-open mr-1.5 inline-block h-2.5 w-2.5 rounded-[3px] border align-[-1px]" />{t("cal.openLegend")}</span>
        <span><i className="day-free mr-1.5 inline-block h-2.5 w-2.5 rounded-[3px] border border-line-2 align-[-1px]" />{t("cal.free")}</span>
        <span><i className="day-off mr-1.5 inline-block h-2.5 w-2.5 rounded-[3px] border align-[-1px]" />{t("cal.off")}</span>
        <span><i className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-cyan align-[1px]" />{t("calEdit.changedLegend")}</span>
      </div>
    </div>
  );
}
