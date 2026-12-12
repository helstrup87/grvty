"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Check } from "lucide-react";
import { cn } from "@/components/ui";
import type { DayKind } from "@/lib/calendar";
import { confirmCalendarWeek, setWeekCheck } from "@/lib/calendar-actions";

const KIND_CLASS: Record<DayKind, string> = {
  consulting: "day-consulting",
  fractional: "day-fractional",
  equity: "day-equity",
  free: "day-free",
  open: "day-open",
  off: "day-off",
};

/**
 * Ugens tjek (designmodellen › Kalender-retninger, E): fredag til søndag spørger Overblik,
 * om næste uge ser rigtig ud. Ét tryk bekræfter; "Ret" åbner ugen i kalenderen.
 * Tæller ikke med i antallet af ting, der venter.
 */
export function WeekCheck({
  week,
  days,
  editHref,
}: {
  week: string;
  days: { key: string; kind: DayKind; text: string; head: string; exception: boolean }[];
  editHref: string;
}) {
  const t = useTranslations("dash.weekCheck");
  const [pending, start] = useTransition();
  const [done, setDone] = useState<null | "confirmed" | "off">(null);
  const [error, setError] = useState(false);

  const act = (fn: () => Promise<{ ok: boolean }>, state: "confirmed" | "off") =>
    start(async () => {
      setError(false);
      const r = await fn();
      if (r.ok) setDone(state);
      else setError(true);
    });

  if (done) {
    return (
      <div className="card flex items-center gap-3 border-success/35" role="status">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-success/10 text-success">
          <Check size={18} strokeWidth={1.7} />
        </span>
        <span className="text-sm text-ink-2">{done === "confirmed" ? t("thanks") : t("offDone")}</span>
      </div>
    );
  }

  return (
    <section className="card border-cyan/45" aria-labelledby="week-check-title">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="week-check-title" className="text-[15px] font-bold text-ink">
          {t("title")}
        </h2>
        <span className="text-xs font-semibold capitalize text-lilac">{week}</span>
      </div>
      <p className="mt-1 text-[12.5px] text-ink-3">{t("body")}</p>
      <div className="mt-3 grid grid-cols-5 gap-1.5 sm:max-w-[560px]">
        {days.map((d) => (
          <div key={d.key} className="min-w-0">
            <div className="mb-1 text-[11px] font-semibold capitalize text-ink-4">{d.head}</div>
            <div
              className={cn(
                "relative flex h-10 items-center overflow-hidden whitespace-nowrap rounded-[10px] border border-line px-1.5 text-[11px] font-semibold",
                KIND_CLASS[d.kind],
              )}
            >
              <span className="truncate">{d.text}</span>
              {d.exception && <span aria-hidden className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-cyan" />}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3.5 flex items-center gap-2">
        <Link href={editHref} className="btn-secondary">
          {t("edit")}
        </Link>
        <button type="button" disabled={pending} onClick={() => act(confirmCalendarWeek, "confirmed")} className="btn-primary flex-1 sm:flex-none">
          <Check size={16} strokeWidth={1.7} /> {t("confirm")}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => act(() => setWeekCheck(false), "off")}
          className="ml-auto text-xs font-semibold text-ink-3 hover:text-ink max-sm:hidden"
        >
          {t("turnOff")}
        </button>
      </div>
      <button type="button" disabled={pending} onClick={() => act(() => setWeekCheck(false), "off")} className="mt-2.5 text-xs font-semibold text-ink-3 sm:hidden">
        {t("turnOff")}
      </button>
      {error && <p className="mt-2 text-xs text-danger" role="alert">{t("error")}</p>}
    </section>
  );
}
