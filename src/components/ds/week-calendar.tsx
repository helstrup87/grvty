import { getTranslations, getLocale } from "next-intl/server";
import type { CalendarDay, CalendarWeek } from "@/lib/calendar";
import { weekLabel } from "@/lib/next-steps";
import { cn } from "@/components/ui";

export const KIND_CLASS = {
  consulting: "day-consulting",
  fractional: "day-fractional",
  equity: "day-equity",
  free: "day-free",
  open: "day-open",
  off: "day-off",
} as const;

type T = Awaited<ReturnType<typeof getTranslations<"ds">>>;

/** Teksten på en dagflise (`short` til de smalle fliser på mobil). Delt mellem kalenderen og ugestriben på mobil. */
export function dayText(d: CalendarDay, t: T, short = false) {
  if (d.kind === "open") return d.matchScore ? t(short ? "cal.openMatchShort" : "cal.openMatch", { score: d.matchScore }) : t("cal.open");
  if (short && d.kind === "equity" && !d.label) return t("cal.equityShort");
  if (d.kind === "off") return t("cal.off");
  if (d.kind === "free") return t("cal.free");
  return d.label ?? t(`cal.${d.kind}`);
}

/** Signature: the 4-week calendar of day tiles (DESIGN.md › Components). */
export async function WeekCalendar({ weeks }: { weeks: CalendarWeek[] }) {
  const t = await getTranslations("ds");
  const tp = await getTranslations("profile");
  const locale = await getLocale();
  const days = ["mon", "tue", "wed", "thu", "fri"] as const;
  return (
    <div>
      <div className="mt-4 grid grid-cols-[64px_repeat(5,minmax(0,1fr))] gap-1.5 sm:grid-cols-[76px_repeat(5,minmax(0,1fr))]">
        <div />
        {days.map((d) => (
          <div key={d} className="px-0.5 pb-0.5 text-[11.5px] font-semibold text-ink-4">
            {tp(`days.${d}`)}
          </div>
        ))}
        {weeks.map((w) => (
          <div key={w.start.toISOString()} className="contents">
            <div className="flex items-center text-xs capitalize text-ink-3">{weekLabel(w.start, locale)}</div>
            {w.days.map((d) => (
              <div
                key={d.date.toISOString()}
                className={cn(
                  "flex h-[38px] items-center overflow-hidden whitespace-nowrap rounded-[10px] border border-line px-2.5 text-xs font-semibold",
                  KIND_CLASS[d.kind],
                  d.today && "ring-2 ring-cyan",
                )}
                title={d.date.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" })}
              >
                <span className="truncate">
                  {dayText(d, t)}
                  {d.today && d.kind !== "off" ? <span className="font-normal opacity-80"> · {t("cal.today")}</span> : null}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-ink-4">
        <span><i className="day-consulting mr-1.5 inline-block h-2.5 w-2.5 rounded-[3px] align-[-1px]" />{t("cal.consulting")}</span>
        <span><i className="day-fractional mr-1.5 inline-block h-2.5 w-2.5 rounded-[3px] border align-[-1px]" />{t("cal.fractional")}</span>
        <span><i className="day-equity mr-1.5 inline-block h-2.5 w-2.5 rounded-[3px] border align-[-1px]" />{t("cal.equity")}</span>
        <span><i className="day-open mr-1.5 inline-block h-2.5 w-2.5 rounded-[3px] border align-[-1px]" />{t("cal.openLegend")}</span>
        <span><i className="day-free mr-1.5 inline-block h-2.5 w-2.5 rounded-[3px] border border-line-2 align-[-1px]" />{t("cal.free")}</span>
        <span><i className="day-off mr-1.5 inline-block h-2.5 w-2.5 rounded-[3px] border align-[-1px]" />{t("cal.off")}</span>
      </div>
    </div>
  );
}
