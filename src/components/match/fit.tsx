import { getLocale, getTranslations } from "next-intl/server";
import { Check, Minus, X } from "lucide-react";
import { cn } from "@/components/ui";
import { formatMoney } from "@/lib/money";
import type { FitLevel, MatchFit } from "@/lib/match-fit";

const tone: Record<FitLevel, string> = { ok: "text-success", mid: "text-warning", no: "text-danger" };
const dot: Record<FitLevel, string> = { ok: "bg-success/15", mid: "bg-warning/15", no: "bg-danger/15" };
const Icon = ({ level }: { level: FitLevel }) => {
  const I = level === "ok" ? Check : level === "mid" ? Minus : X;
  return (
    <span className={cn("grid h-4 w-4 flex-none place-items-center rounded-full", dot[level])}>
      <I size={10} strokeWidth={3} aria-hidden />
    </span>
  );
};

/** Pasform i fire punkter: kompetencer, tid, pris og start. Beregnet af data, ikke AI. */
export async function FitGrid({ fit, currency, compact = false }: { fit: MatchFit; currency: string; compact?: boolean }) {
  const t = await getTranslations("matches.fit");
  const locale = await getLocale();
  const money = (v: number) => formatMoney(v, currency, locale).replace(/,00(?=\D*$)/, "");
  const month = (m: number) => new Date(Date.UTC(2027, m - 1, 1)).toLocaleDateString(locale, { month: "long", timeZone: "UTC" });
  const date = (d: Date) => d.toLocaleDateString(locale, { day: "numeric", month: "short", timeZone: "UTC" });
  const { skills, time, rate, start } = fit;
  const items: { key: string; level: FitLevel; text: string }[] = [
    {
      key: "skills",
      level: skills.level,
      text:
        skills.total === 0
          ? t("skillsNoNeed")
          : skills.matched.length
            ? t("skillsText", { matched: skills.matched.length, total: skills.total }) + (compact ? "" : ` · ${skills.matched.join(", ")}`)
            : t("skillsNone", { total: skills.total }),
    },
    {
      key: "time",
      level: time.level,
      text: !time.hasPattern
        ? t("timeNoPattern")
        : time.need == null
          ? t("timeAny", { have: time.have })
          : time.have >= time.need
            ? t("timeOk", { have: time.have, need: time.need })
            : time.have > 0
              ? t("timeShort", { have: time.have, need: time.need })
              : t("timeNone"),
    },
    {
      key: "rate",
      level: rate.level,
      text:
        rate.rate == null
          ? t("rateNone")
          : !rate.budget
            ? t("rateNoBudget", { rate: money(rate.rate) })
            : rate.level !== "ok"
              ? t("rateOver", { rate: money(rate.rate), max: money(rate.budget.max) })
              : rate.upper
                ? t("rateUpper", { rate: money(rate.rate) })
                : t("rateIn", { rate: money(rate.rate) }),
    },
    {
      key: "start",
      level: start.level,
      text: start.blockedMonth
        ? t("startMonth", { month: month((start.needStart ?? new Date()).getUTCMonth() + 1) })
        : start.from
          ? t("startFrom", { date: date(start.from) })
          : t("startOk"),
    },
  ];
  return (
    <ul className={cn("mt-3 grid gap-1.5", compact ? "grid-cols-2" : "grid-cols-2 lg:grid-cols-4")} aria-label={t("label")}>
      {items.map((i) => (
        <li key={i.key} className="rounded-[10px] border border-line bg-space px-2.5 py-2 text-[12px] leading-snug text-ink-3">
          <span className={cn("mb-0.5 flex items-center gap-1.5 text-[11.5px] font-bold", tone[i.level])}>
            <Icon level={i.level} /> {t(i.key)}
            <span className="sr-only">: {t(`level.${i.level}`)}</span>
          </span>
          {i.text}
        </li>
      ))}
    </ul>
  );
}

const dayTone: Record<string, string> = {
  CONSULTING: "border-transparent bg-[#4b27c9] text-white",
  FRACTIONAL: "border-cyan/40 bg-cyan/15 text-ink",
  STARTUP: "border-violet/40 bg-[repeating-linear-gradient(135deg,rgba(110,59,255,.3)_0_5px,rgba(110,59,255,.12)_5px_10px)] text-lilac",
  FREE: "border-dashed border-line-2 text-ink-4",
  OFF: "border-pink/45 bg-pink/10 text-pink",
};

/** Konsulentens uge i opgavens startuge, med kalenderens undtagelser. */
export async function WeekFit({ fit, own = false }: { fit: MatchFit; own?: boolean }) {
  const t = await getTranslations("matches.fit");
  const tp = await getTranslations("profile");
  const locale = await getLocale();
  const from = fit.week[0].date.toLocaleDateString(locale, { day: "numeric", month: "short", timeZone: "UTC" });
  const note = [fit.time.need != null && t("weekNeed", { need: fit.time.need }), fit.time.off > 0 && t("weekOff", { n: fit.time.off })].filter(Boolean).join(" · ");
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-ink-4">
      <span>
        {t(own ? "weekOwn" : "week", { date: from })}
        {note && ` · ${note}`}
      </span>
      <span className="flex gap-1">
        {fit.week.map((d) => (
          <span
            key={d.day}
            title={d.role === "OFF" ? t("off") : tp(`dayRoles.${d.role}`)}
            className={cn("grid h-6 w-[38px] place-items-center rounded-[7px] border text-[10px] font-bold", dayTone[d.role] ?? dayTone.FREE)}
          >
            {tp(`days.${d.day}`)}
          </span>
        ))}
      </span>
    </div>
  );
}
