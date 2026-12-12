"use client";
import { useMemo, useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import { ArrowRight } from "lucide-react";
import { saveTerms } from "@/app/(app)/onboarding/actions";
import { SubmitButton } from "@/components/submit-button";

type DayRole = "CONSULTING" | "FRACTIONAL" | "STARTUP" | "FREE";
type Loc = "REMOTE" | "HYBRID" | "ON_SITE";
type Contract = "UP_TO_3_MONTHS" | "FROM_3_TO_6_MONTHS" | "OVER_6_MONTHS" | "ANY";
type Visibility = "PUBLIC" | "MATCHING_ONLY" | "ANONYMOUS";

export interface TermsInitial {
  week: Record<string, DayRole>;
  dayRate: number | null;
  availableFrom: string;
  unavailableMonths: number[];
  contractLength: Contract;
  locations: Loc[];
  compensation: "CASH_ONLY" | "CASH_AND_EQUITY";
  visibility: Visibility;
}
export interface Opportunity {
  id: string;
  title: string;
  daysPerWeek: number | null;
  durationWeeks: number | null;
  location: Loc | null;
  compensation: "CASH" | "HYBRID" | "EQUITY";
  budgetPerDay: number | null;
}

const DAYS = ["mon", "tue", "wed", "thu", "fri"] as const;
const ROLES: DayRole[] = ["CONSULTING", "FRACTIONAL", "STARTUP", "FREE"];
const ROLE_CLASS: Record<DayRole, string> = { CONSULTING: "day-consulting", FRACTIONAL: "day-fractional", STARTUP: "day-equity", FREE: "day-free" };

function contractFits(c: Contract, weeks: number | null) {
  if (c === "ANY" || weeks == null) return true;
  if (c === "UP_TO_3_MONTHS") return weeks <= 14;
  if (c === "FROM_3_TO_6_MONTHS") return weeks >= 12 && weeks <= 27;
  return weeks >= 24;
}

/** "Din tid. Dine vilkår." – tactile terms editor with live consequences (slide 7). */
export function TermsEditor({
  initial,
  opportunities,
  band,
  returnTo,
  submitLabel,
  backHref,
}: {
  initial: TermsInitial;
  opportunities: Opportunity[];
  band: { low: number; high: number } | null;
  returnTo: string;
  submitLabel: string;
  backHref?: string;
}) {
  const t = useTranslations("terms");
  const tp = useTranslations("profile");
  const locale = useLocale();
  const [week, setWeek] = useState(initial.week);
  const [off, setOff] = useState<number[]>(initial.unavailableMonths);
  const [rate, setRate] = useState(initial.dayRate ?? 8000);
  const [contract, setContract] = useState<Contract>(initial.contractLength);
  const [locs, setLocs] = useState<Loc[]>(initial.locations);
  const [vis, setVis] = useState<Visibility>(initial.visibility);
  const fmt = (n: number) => new Intl.NumberFormat(locale === "da" ? "da-DK" : "en-GB", { maximumFractionDigits: 0 }).format(n);

  const consultingDays = DAYS.filter((d) => week[d] === "CONSULTING" || week[d] === "FRACTIONAL").length;
  const equityDays = DAYS.filter((d) => week[d] === "STARTUP").length;
  const months = 12 - off.length;
  const monthly = consultingDays * rate * 4.33;
  const compensation = equityDays > 0 ? "CASH_AND_EQUITY" : "CASH_ONLY";
  const MIN = 3000;
  const MAX = 15000;
  const pos = (v: number) => ((Math.min(MAX, Math.max(MIN, v)) - MIN) / (MAX - MIN)) * 100;

  const fits = useMemo(
    () =>
      opportunities.map((o) => {
        let reason: string | null = null;
        if (o.compensation !== "CASH" && equityDays === 0) reason = t("fit.equity");
        else if (o.location && locs.length && !locs.includes(o.location)) reason = t("fit.location");
        else if (o.daysPerWeek && o.compensation !== "EQUITY" && o.daysPerWeek > consultingDays) reason = t("fit.days", { n: o.daysPerWeek });
        else if (o.budgetPerDay && rate > o.budgetPerDay * 1.05) reason = t("fit.rate");
        else if (!contractFits(contract, o.durationWeeks)) reason = t("fit.length");
        return { ...o, reason };
      }),
    [opportunities, equityDays, locs, consultingDays, rate, contract, t],
  );
  const fitting = fits.filter((f) => !f.reason).length;
  const cycle = (d: string) => setWeek((w) => ({ ...w, [d]: ROLES[(ROLES.indexOf(w[d] ?? "FREE") + 1) % ROLES.length] }));
  const segBtn = (on: boolean) =>
    `h-7 whitespace-nowrap rounded-full px-3 text-[12.5px] transition ${on ? "bg-surface-3 text-ink shadow-[inset_0_0_0_1px_rgba(110,59,255,0.6)]" : "text-ink-3 hover:text-ink"}`;

  return (
    <form action={saveTerms} className="grid gap-5 lg:grid-cols-[1.1fr_1fr]">
      <input type="hidden" name="returnTo" value={returnTo} />
      {DAYS.map((d) => (
        <input key={d} type="hidden" name={`day_${d}`} value={week[d] ?? "FREE"} />
      ))}
      {off.map((m) => (
        <input key={m} type="hidden" name="unavailableMonths" value={m} />
      ))}
      {locs.map((l) => (
        <input key={l} type="hidden" name="locations" value={l} />
      ))}
      <input type="hidden" name="dayRate" value={rate} />
      <input type="hidden" name="hourlyRate" value={Math.round(rate / 7.5)} />
      <input type="hidden" name="contractLength" value={contract} />
      <input type="hidden" name="compensation" value={compensation} />
      <input type="hidden" name="equityDaysPerWeek" value={equityDays || ""} />
      <input type="hidden" name="visibility" value={vis} />
      <input type="hidden" name="availableFrom" value={initial.availableFrom} />

      <section className="card flex flex-col gap-6">
        <div>
          <div className="mb-2.5 flex justify-between text-[12.5px] font-semibold text-ink-3">
            {t("months")} <span className="num text-ink">{t("monthsOf", { n: months })}</span>
          </div>
          <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
              const isOff = off.includes(m);
              return (
                <button
                  key={m}
                  type="button"
                  aria-pressed={!isOff}
                  onClick={() => setOff((o) => (isOff ? o.filter((x) => x !== m) : [...o, m].sort((a, b) => a - b)))}
                  className={`h-[34px] rounded-[9px] border text-xs font-semibold transition ${
                    isOff ? "border-dashed border-line-2 text-ink-4" : "border-violet/60 bg-violet/20 text-ink"
                  }`}
                >
                  {tp(`months.${m}`)}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[11.5px] text-ink-4">{t("monthsHint")}</p>
        </div>

        <div>
          <div className="mb-2.5 flex justify-between text-[12.5px] font-semibold text-ink-3">
            {t("week")} <span className="font-normal text-ink-4">{t("tapDay")}</span>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {DAYS.map((d) => {
              const r = week[d] ?? "FREE";
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => cycle(d)}
                  className={`flex h-[74px] flex-col justify-between rounded-xl border border-line-2 p-2.5 text-left text-xs transition hover:brightness-110 ${ROLE_CLASS[r]}`}
                  aria-label={`${tp(`days.${d}`)}: ${tp(`dayRoles.${r}`)}`}
                >
                  <span className="opacity-75">{tp(`days.${d}`)}</span>
                  <b className="text-[12.5px] font-semibold text-ink">{tp(`dayRoles.${r}`)}</b>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="mb-2.5 flex justify-between text-[12.5px] font-semibold text-ink-3">
            {t("dayRate")} <span className="num text-ink">{fmt(rate)} kr.</span>
          </div>
          <div className="relative h-7">
            <span className="absolute inset-x-0 top-[13px] h-[3px] rounded-full bg-surface-3" />
            {band && (
              <span
                className="absolute top-[22px] h-1 rounded-full bg-cyan/30"
                style={{ left: `${pos(band.low)}%`, width: `${pos(band.high) - pos(band.low)}%` }}
                title={t("band", { low: fmt(band.low), high: fmt(band.high) })}
              />
            )}
            <span className="grad-bg absolute left-0 top-[13px] h-[3px] rounded-full" style={{ width: `${pos(rate)}%` }} />
            <input
              type="range"
              min={MIN}
              max={MAX}
              step={100}
              value={rate}
              onChange={(e) => setRate(Number(e.target.value))}
              aria-label={t("dayRate")}
              className="absolute inset-0 h-7 w-full cursor-pointer appearance-none bg-transparent [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-space [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-space [&::-webkit-slider-thumb]:shadow-[0_0_0_5px_rgba(110,59,255,0.25)]"
            />
          </div>
          <p className="mt-2 text-[11.5px] text-ink-4">
            {band ? t("band", { low: fmt(band.low), high: fmt(band.high) }) : t("noBand")} {t("hourly", { n: fmt(Math.round(rate / 7.5)) })}
          </p>
        </div>

        {/* Side om side når der er plads, ellers under hinanden: segmenterne må aldrig overlappe */}
        <div className="flex flex-wrap gap-x-8 gap-y-5">
          <div>
            <div className="mb-2.5 text-[12.5px] font-semibold text-ink-3">{t("contract")}</div>
            <div className="inline-flex gap-0.5 rounded-full border border-line-2 p-[3px]" role="radiogroup">
              {(["UP_TO_3_MONTHS", "FROM_3_TO_6_MONTHS", "OVER_6_MONTHS", "ANY"] as const).map((c) => (
                <button key={c} type="button" role="radio" aria-checked={contract === c} onClick={() => setContract(c)} className={segBtn(contract === c)}>
                  {tp(`contract.${c}`)}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-2.5 text-[12.5px] font-semibold text-ink-3">{t("location")}</div>
            <div className="inline-flex gap-0.5 rounded-full border border-line-2 p-[3px]">
              {(["REMOTE", "HYBRID", "ON_SITE"] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  aria-pressed={locs.includes(l)}
                  onClick={() => setLocs((x) => (x.includes(l) ? x.filter((y) => y !== l) : [...x, l]))}
                  className={segBtn(locs.includes(l))}
                >
                  {tp(`locations.${l}`)}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <div className="mb-2.5 text-[12.5px] font-semibold text-ink-3">{t("visibility")}</div>
          <div className="grid gap-2 sm:grid-cols-3" role="radiogroup">
            {(["PUBLIC", "MATCHING_ONLY", "ANONYMOUS"] as const).map((v) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={vis === v}
                onClick={() => setVis(v)}
                className={`rounded-xl border p-3 text-left transition ${vis === v ? "border-violet bg-violet/12" : "border-line-2 hover:border-lilac/40"}`}
              >
                <b className="block text-[13px] text-ink">{tp(`visibilityOptions.${v}`)}</b>
                <span className="text-xs text-ink-4">{t(`vis.${v}`)}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="flex flex-col gap-4">
        <div className="grid gap-3.5 sm:grid-cols-[1.2fr_1fr]">
          <section className="card">
            <div className="mb-1.5 text-xs text-ink-4">{t("income")}</div>
            <div className="num text-[38px] font-extrabold leading-none tracking-[-0.035em] text-ice">≈ {fmt(Math.round(monthly / 100) * 100)} kr.</div>
            <p className="mt-2.5 text-[11.5px] text-ink-4">{t("incomeHint", { year: fmt(Math.round((monthly * months) / 100) * 100), months, days: consultingDays })}</p>
          </section>
          <section className="rounded-[18px] border border-dashed border-lilac/45 p-[22px]">
            <div className="mb-1.5 text-xs text-ink-4">{t("equity")}</div>
            <div className="text-base font-bold leading-snug text-ink">{equityDays ? t("equityDays", { n: equityDays }) : t("noEquity")}</div>
            <p className="mt-1.5 text-[11.5px] text-ink-4">{t("equityHint")}</p>
          </section>
        </div>
        <section className="card">
          <div className="mb-2 flex items-center gap-2">
            <h2 className="text-base font-bold">{t("fitting")}</h2>
            <span className="num ml-auto rounded-full border border-violet/50 bg-violet/15 px-2.5 text-[11.5px] font-semibold leading-[22px] text-lilac">
              {t("fitOf", { n: fitting, total: fits.length })}
            </span>
          </div>
          {fits.length === 0 ? (
            <p className="py-6 text-center text-sm text-ink-4">{t("noOpportunities")}</p>
          ) : (
            fits.slice(0, 7).map((f) => (
              <div key={f.id} className="flex items-center gap-3 border-t border-line py-3 first:border-t-0">
                <div className="min-w-0">
                  <div className="truncate text-[13.5px] font-semibold text-ink">{f.title}</div>
                  <div className="text-xs text-ink-4">
                    {[f.daysPerWeek && t("perWeek", { n: f.daysPerWeek }), f.durationWeeks && t("weeks", { n: f.durationWeeks }), f.location && tp(`locations.${f.location}`), t(`comp.${f.compensation}`)]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                </div>
                <span
                  className={`ml-auto whitespace-nowrap rounded-full border px-2.5 text-[11.5px] font-semibold leading-[22px] ${
                    f.reason ? "border-warning/45 bg-warning/10 text-warning" : "border-success/45 bg-success/10 text-success"
                  }`}
                >
                  {f.reason ?? t("fits")}
                </span>
              </div>
            ))
          )}
        </section>
        <div className="flex items-center justify-between">
          {backHref ? (
            <a href={backHref} className="btn-ghost">
              {t("back")}
            </a>
          ) : (
            <span />
          )}
          <SubmitButton>
            {submitLabel} <ArrowRight size={16} />
          </SubmitButton>
        </div>
      </div>
    </form>
  );
}
