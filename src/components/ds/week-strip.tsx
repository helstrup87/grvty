import { getTranslations, getLocale } from "next-intl/server";
import type { CalendarWeek } from "@/lib/calendar";
import { weekLabel } from "@/lib/next-steps";
import { cn } from "@/components/ui";
import { KIND_CLASS, dayText } from "./week-calendar";

/**
 * Kalenderen på mobil: ugerne side om side i en vandret stribe, man stryger igennem.
 * Samme dagfliser som WeekCalendar. Næste uge titter frem i kanten, så det er tydeligt, at der er mere.
 */
export async function WeekStrip({ weeks }: { weeks: CalendarWeek[] }) {
  const t = await getTranslations("ds");
  const locale = await getLocale();
  return (
    <div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {weeks.map((w) => (
        <div key={w.start.toISOString()} className="shrink-0 snap-start">
          <div className="mb-1.5 text-xs font-semibold capitalize text-ink-3">{weekLabel(w.start, locale)}</div>
          <div className="flex gap-1.5">
            {w.days.map((d) => (
              <div key={d.date.toISOString()} className="w-[54px]">
                <div className={cn("mb-1 text-[11px] font-semibold capitalize", d.today ? "text-cyan-ink" : "text-ink-4")}>
                  {d.date.toLocaleDateString(locale, { weekday: "short", timeZone: "UTC" }).replace(".", "")} {d.date.getUTCDate()}
                </div>
                <div
                  className={cn(
                    "flex h-11 items-center overflow-hidden whitespace-nowrap rounded-[10px] border border-line px-1.5 text-[11px] font-semibold",
                    KIND_CLASS[d.kind],
                    d.today && "ring-2 ring-cyan",
                  )}
                  title={d.date.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}
                >
                  <span className="truncate">{dayText(d, t, true)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
