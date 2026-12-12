"use client";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { useTranslations } from "next-intl";
import { CalendarPlus, Undo2, X } from "lucide-react";
import { CalendarSubscribe } from "./calendar-subscribe";
import { cn } from "@/components/ui";
import type { CalendarRole, DayKind } from "@/lib/calendar";
import type { DayRole } from "@/lib/profile";
import {
  setCalendarDay,
  setCalendarRange,
  makeCalendarDayWeekly,
  setWeekCheck,
} from "@/lib/calendar-actions";

export interface EditorDay {
  key: string; // YYYY-MM-DD
  kind: DayKind;
  role: CalendarRole;
  patternRole: CalendarRole;
  exception: boolean;
  today: boolean;
  text: string;
  short: string;
  head: string; // "tor 7"
  long: string; // "torsdag 7. januar"
  weekday: string; // "torsdag"
}
export interface EditorWeek {
  key: string;
  label: string;
  days: EditorDay[];
}

const KIND_CLASS: Record<DayKind, string> = {
  consulting: "day-consulting",
  fractional: "day-fractional",
  equity: "day-equity",
  free: "day-free",
  open: "day-open",
  off: "day-off",
};
const ROLE_CLASS: Record<CalendarRole, string> = {
  CONSULTING: "day-consulting",
  FRACTIONAL: "day-fractional",
  STARTUP: "day-equity",
  FREE: "day-free",
  OFF: "day-off",
};
const ROLES: CalendarRole[] = [
  "CONSULTING",
  "FRACTIONAL",
  "STARTUP",
  "FREE",
  "OFF",
];

type Undo = {
  day: string;
  prev: CalendarRole | null;
  msg: string;
  canUndo?: boolean;
};

/**
 * Kalenderen på Overblik, hvor man retter dagen dér, hvor man ser den (designmodellen › Kalender-retninger, B).
 * Tryk på en dag: valget folder sig ud under ugen og gemmes ved tryk. Fortryd, nulstil til den faste uge,
 * gør dagen fast hver uge, eller markér flere dage som ikke tilgængelige.
 */
export function CalendarEditor({
  weeks,
  variant,
  dayHeads = [],
  initialDay,
  confirmedDays,
  weekCheck,
  hasClients,
  feedUrl,
}: {
  weeks: EditorWeek[];
  variant: "grid" | "strip";
  dayHeads?: string[];
  initialDay?: string;
  confirmedDays: number | null;
  weekCheck: boolean;
  hasClients: boolean;
  feedUrl: string | null;
}) {
  const t = useTranslations("ds");
  const [open, setOpen] = useState<string | null>(
    initialDay && weeks.some((w) => w.days.some((d) => d.key === initialDay))
      ? initialDay
      : null,
  );
  const [undo, setUndo] = useState<Undo | null>(null);
  const [subscribe, setSubscribe] = useState(false);
  const [picked, setPicked] = useState<Record<string, CalendarRole>>({});
  const [error, setError] = useState(false);
  const [rangeTo, setRangeTo] = useState("");
  const [pending, start] = useTransition();
  const rootRef = useRef<HTMLDivElement>(null);
  const rangeId = useId();

  // Nye data fra serveren afløser de valg, der ventede på svar.
  useEffect(() => setPicked({}), [weeks]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  const all = useMemo(() => weeks.flatMap((w) => w.days), [weeks]);
  const day = all.find((d) => d.key === open) ?? null;

  // "Ret" fra ugens tjek lander med ?day=: åbn dagen og rul den frem (også ved navigation på samme side).
  useEffect(() => {
    if (!initialDay || !all.some((d) => d.key === initialDay)) return;
    setOpen(initialDay);
    requestAnimationFrame(() =>
      rootRef.current
        ?.querySelector(`[data-day="${initialDay}"]`)
        ?.scrollIntoView({
          block: "center",
          inline: "start",
          behavior: "smooth",
        }),
    );
    // all ændrer sig ved hver gemning; kun et nyt initialDay skal åbne dagen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialDay]);
  const role = day ? (picked[day.key] ?? day.role) : null;

  function run(fn: () => Promise<{ ok: boolean }>, after?: () => void) {
    setError(false);
    start(async () => {
      const r = await fn();
      if (!r.ok) setError(true);
      else after?.();
    });
  }

  function choose(d: EditorDay, r: CalendarRole) {
    if (r === (picked[d.key] ?? d.role)) return;
    const prev = d.exception ? d.role : null;
    setPicked((p) => ({ ...p, [d.key]: r }));
    setRangeTo("");
    run(
      () => setCalendarDay(d.key, r === d.patternRole ? null : r),
      () =>
        setUndo({
          day: d.key,
          prev,
          msg: t("calEdit.saved", {
            day: d.long,
            role: t(`calEdit.roles.${r}`),
          }),
        }),
    );
  }

  function reset(d: EditorDay) {
    setPicked((p) => ({ ...p, [d.key]: d.patternRole }));
    run(
      () => setCalendarDay(d.key, null),
      () =>
        setUndo({
          day: d.key,
          prev: d.role,
          msg: t("calEdit.resetDone", { day: d.long }),
        }),
    );
  }

  function doUndo() {
    if (!undo) return;
    const u = undo;
    setPicked((p) => {
      const n = { ...p };
      delete n[u.day];
      return n;
    });
    run(
      () => setCalendarDay(u.day, u.prev),
      () => setUndo(null),
    );
  }

  const tile = (d: EditorDay, short: boolean) => (
    <button
      type="button"
      onClick={() => {
        setOpen(open === d.key ? null : d.key);
        setRangeTo("");
      }}
      data-day={d.key}
      aria-expanded={open === d.key}
      aria-label={`${d.long}: ${d.text}${d.exception ? ` (${t("calEdit.changed")})` : ""}`}
      title={d.long}
      className={cn(
        "relative flex w-full items-center overflow-hidden whitespace-nowrap rounded-[10px] border border-line text-left font-semibold transition-[box-shadow,opacity] duration-150",
        short ? "h-11 px-1 text-[11px]" : "h-[38px] px-2.5 text-xs",
        KIND_CLASS[d.kind],
        d.today && "ring-2 ring-cyan",
        open === d.key && "outline-2 outline-offset-2 outline-cyan",
        pending && picked[d.key] && "opacity-60",
        "hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan",
      )}
    >
      <span className="truncate">
        {short ? d.short : d.text}
        {!short && d.today && d.kind !== "off" ? (
          <span className="font-normal opacity-80"> · {t("cal.today")}</span>
        ) : null}
      </span>
      {d.exception && (
        <span
          aria-hidden
          className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-cyan"
        />
      )}
    </button>
  );

  const panel = day && role && (
    <div
      className="rounded-[14px] border border-line-2 bg-surface-2 p-3"
      role="group"
      aria-label={day.long}
    >
      <div className="mb-2.5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-semibold text-ink first-letter:uppercase">
            {day.long}
          </div>
          <div className="text-xs text-ink-3">
            {t("calEdit.pattern", {
              role: t(`calEdit.roles.${day.patternRole}`),
            })}
            {role !== day.patternRole ? ` · ${t("calEdit.changed")}` : ""}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen(null)}
          className="-mr-1 -mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-[10px] text-ink-3 hover:bg-surface-3"
          aria-label={t("calEdit.close")}
        >
          <X size={16} strokeWidth={1.7} />
        </button>
      </div>
      <div className="grid grid-cols-5 gap-1.5 max-sm:grid-cols-3">
        {ROLES.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => choose(day, r)}
            aria-pressed={role === r}
            disabled={pending}
            className={cn(
              "flex h-11 items-center justify-center rounded-[12px] border border-line px-1.5 text-center text-[11.5px] font-semibold leading-tight transition-shadow duration-150 disabled:cursor-wait",
              ROLE_CLASS[r],
              r === "OFF" && "max-sm:col-span-1",
              role === r && "outline-2 outline-offset-2 outline-cyan",
            )}
          >
            {t(`calEdit.roles.${r}`)}
          </button>
        ))}
      </div>

      {hasClients &&
        (role === "FREE" || role === "OFF") &&
        (day.patternRole === "CONSULTING" ||
          day.patternRole === "FRACTIONAL") && (
          <p className="mt-2.5 rounded-[10px] border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning">
            {t("calEdit.clientNote")}
          </p>
        )}

      {role === "OFF" && (
        <form
          className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-ink-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!rangeTo) return;
            run(
              () => setCalendarRange(day.key, rangeTo),
              () =>
                setUndo({
                  day: day.key,
                  prev: null,
                  msg: t("calEdit.rangeDone"),
                  canUndo: false,
                }),
            );
          }}
        >
          <label htmlFor={rangeId}>{t("calEdit.rangeLabel")}</label>
          <input
            id={rangeId}
            type="date"
            min={day.key}
            value={rangeTo}
            onChange={(e) => setRangeTo(e.target.value)}
            className="input h-9 w-auto py-0 text-sm"
          />
          <button
            type="submit"
            disabled={!rangeTo || pending}
            className="btn-secondary h-9 px-3 text-xs"
          >
            {t("calEdit.rangeAction")}
          </button>
        </form>
      )}

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs">
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {role !== day.patternRole && (
            <button
              type="button"
              disabled={pending}
              onClick={() => reset(day)}
              className="font-semibold text-lilac hover:underline"
            >
              {t("calEdit.reset")}
            </button>
          )}
          {role !== day.patternRole && role !== "OFF" && (
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                run(
                  () => makeCalendarDayWeekly(day.key, role as DayRole),
                  () => setUndo(null),
                )
              }
              className="font-semibold text-lilac hover:underline"
            >
              {t("calEdit.makeWeekly", { weekday: day.weekday })}
            </button>
          )}
        </div>
        <span aria-live="polite" className="flex items-center gap-3 text-ink-3">
          {error ? (
            <span className="text-danger">{t("calEdit.error")}</span>
          ) : pending ? (
            t("calEdit.saving")
          ) : undo && undo.day === day.key ? (
            <>
              <span>
                {undo.canUndo === false ? undo.msg : t("calEdit.savedShort")}
              </span>
              {undo.canUndo !== false && (
                <button
                  type="button"
                  onClick={doUndo}
                  className="inline-flex items-center gap-1 font-semibold text-lilac hover:underline"
                >
                  <Undo2 size={13} strokeWidth={1.7} /> {t("calEdit.undo")}
                </button>
              )}
            </>
          ) : null}
        </span>
      </div>
    </div>
  );

  const footer = (
    <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-ink-4">
      <span>
        {confirmedDays == null
          ? t("calEdit.neverConfirmed")
          : confirmedDays === 0
            ? t("calEdit.confirmedToday")
            : t("calEdit.confirmedAgo", { n: confirmedDays })}
      </span>
      <span className="max-sm:hidden">·</span>
      <button
        type="button"
        onClick={() => setSubscribe((v) => !v)}
        aria-expanded={subscribe}
        className="inline-flex items-center gap-1 font-semibold text-lilac hover:underline"
      >
        <CalendarPlus size={13} strokeWidth={1.7} />
        {feedUrl ? t("calFeed.subscribed") : t("calFeed.open")}
      </button>
      {!weekCheck && (
        <>
          <span>·</span>
          <span>{t("calEdit.checkOff")}</span>
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => setWeekCheck(true))}
            className="font-semibold text-lilac hover:underline"
          >
            {t("calEdit.checkOn")}
          </button>
        </>
      )}
      {undo && undo.day !== open && undo.canUndo !== false && (
        <span className="ml-auto flex items-center gap-2" aria-live="polite">
          {undo.msg}
          <button
            type="button"
            onClick={doUndo}
            className="inline-flex items-center gap-1 font-semibold text-lilac hover:underline"
          >
            <Undo2 size={13} strokeWidth={1.7} /> {t("calEdit.undo")}
          </button>
        </span>
      )}
    </div>
  );

  if (variant === "strip") {
    return (
      <div ref={rootRef}>
        <div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {weeks.map((w) => (
            <div key={w.key} className="shrink-0 snap-start">
              <div className="mb-1.5 text-xs font-semibold capitalize text-ink-3">
                {w.label}
              </div>
              <div className="flex gap-1.5">
                {w.days.map((d) => (
                  <div key={d.key} className="w-[54px]">
                    <div
                      className={cn(
                        "mb-1 text-[11px] font-semibold capitalize",
                        d.today ? "text-cyan-ink" : "text-ink-4",
                      )}
                    >
                      {d.head}
                    </div>
                    {tile(d, true)}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        {panel && <div className="mt-3">{panel}</div>}
        {footer}
        {subscribe && (
          <CalendarSubscribe
            feedUrl={feedUrl}
            onClose={() => setSubscribe(false)}
          />
        )}
      </div>
    );
  }

  return (
    <div ref={rootRef}>
      <div className="mt-4 grid grid-cols-[64px_repeat(5,minmax(0,1fr))] gap-1.5 sm:grid-cols-[76px_repeat(5,minmax(0,1fr))]">
        <div />
        {dayHeads.map((h) => (
          <div
            key={h}
            className="px-0.5 pb-0.5 text-[11.5px] font-semibold text-ink-4"
          >
            {h}
          </div>
        ))}
        {weeks.map((w) => (
          <div key={w.key} className="contents">
            <div className="flex items-center text-xs capitalize text-ink-3">
              {w.label}
            </div>
            {w.days.map((d) => (
              <div key={d.key}>{tile(d, false)}</div>
            ))}
            {panel && w.days.some((d) => d.key === open) && (
              <div className="col-span-full my-1">{panel}</div>
            )}
          </div>
        ))}
      </div>
      {footer}
      {subscribe && (
        <CalendarSubscribe
          feedUrl={feedUrl}
          onClose={() => setSubscribe(false)}
        />
      )}
    </div>
  );
}
