"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/components/ui";

/**
 * Forsidens levende portefølje-uge (designmodellen › Forside). En illustration, ikke data:
 * dagene går, matches lander på ledige dage, tid godkendes, betalinger tikker ind, og ugen ruller videre.
 * Står stille ved prefers-reduced-motion og pauser, når den er ude af syne.
 */

type Kind = "consulting" | "fractional" | "equity" | "free" | "open";
type Day = { kind: Kind; label: string; short?: string; approved?: boolean; glow?: boolean; fresh?: boolean };
type Week = { n: number; days: Day[] };
type Toast = { id: number; tone: "cyan" | "violet" | "green" | "lilac" | "muted"; title: string; text: string };
type State = { weeks: Week[]; day: number; invoiced: number; toast: Toast | null; seq: number };

const KIND_CLASS: Record<Kind, string> = {
  consulting: "day-consulting",
  fractional: "day-fractional",
  equity: "day-equity",
  free: "day-free",
  open: "day-open",
};
const TONE: Record<Toast["tone"], string> = {
  cyan: "bg-cyan",
  violet: "bg-violet",
  green: "bg-success",
  lilac: "bg-lilac",
  muted: "bg-ink-4",
};

const RATE = 8200;
const TICK = 2800;

type Copy = typeof COPY.da;
const COPY = {
  da: {
    title: "Din portefølje",
    days: ["mandag", "tirsdag", "onsdag", "torsdag", "fredag"],
    short: ["Man", "Tir", "Ons", "Tor", "Fre"],
    week: "Uge",
    free: "Fri",
    open: "Ledig",
    invoiced: "Faktureret via Grvty",
    booked: "Dage booket",
    of: "af",
    equity: "Ejerandele",
    equityValue: "1 aktiv",
    sr: "Illustration af en porteføljeuge: konsulentopgaver, en fractional-rolle og en ejerandel. Nye match lander på ledige dage, tid godkendes, og betalinger tikker ind.",
    match: (score: number) => `Nyt match · ${score}`,
    matchText: (who: string, role: string) => `${who} søger en ${role}`,
    approved: "Tid godkendt",
    approvedText: (who: string, w: number, n: number) => `${who} · uge ${w} · ${n} ${n === 1 ? "dag" : "dage"}`,
    paid: "Betaling modtaget",
    paidText: (who: string, amount: string) => `${who} · ${amount} til dig`,
    milestone: (who: string) => `${who} · milepæl`,
    milestones: ["Første betalende kunde. Din andel følger med.", "Seed-runde lukket. Din andel er registreret.", "Ny produktlancering. Du var med fra start."],
    newWeek: "Ny uge",
    newWeekText: (who: string, w: number) => `${who} er booket mandag i uge ${w}`,
    friday: "Fredag er fri",
    fridayText: "Notifikationerne venter til mandag.",
    roles: { fractional: "fractional CCO", consulting: "konsulent til prisstrategi" },
  },
  en: {
    title: "Your portfolio",
    days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
    short: ["Mon", "Tue", "Wed", "Thu", "Fri"],
    week: "Week",
    free: "Off",
    open: "Open",
    invoiced: "Invoiced via Grvty",
    booked: "Days booked",
    of: "of",
    equity: "Equity stakes",
    equityValue: "1 active",
    sr: "Illustration of a portfolio week: consulting work, a fractional role and an equity stake. New matches land on open days, time is approved and payments come in.",
    match: (score: number) => `New match · ${score}`,
    matchText: (who: string, role: string) => `${who} is looking for a ${role}`,
    approved: "Time approved",
    approvedText: (who: string, w: number, n: number) => `${who} · week ${w} · ${n} ${n === 1 ? "day" : "days"}`,
    paid: "Payment received",
    paidText: (who: string, amount: string) => `${who} · ${amount} to you`,
    milestone: (who: string) => `${who} · milestone`,
    milestones: ["First paying customer. Your stake comes along.", "Seed round closed. Your stake is recorded.", "New product launch. You were there from the start."],
    newWeek: "New week",
    newWeekText: (who: string, w: number) => `${who} is booked on Monday in week ${w}`,
    friday: "Friday is off",
    fridayText: "Notifications wait until Monday.",
    roles: { fractional: "fractional CCO", consulting: "pricing strategy consultant" },
  },
};

const CLIENTS = ["Nordlog", "Kaldera", "Meridian", "Havn"];
const FRACTIONAL = [
  { label: "Fable · CFO", short: "Fable" },
  { label: "Vela · CCO", short: "Vela" },
];
const EQUITY = "Lumen";

function newWeek(n: number, c: Copy, client: string): Week {
  return {
    n,
    days: [
      { kind: "consulting", label: client },
      { kind: "open", label: c.open },
      { kind: "fractional", ...FRACTIONAL[0] },
      { kind: "equity", label: EQUITY },
      { kind: "free", label: c.free },
    ],
  };
}

function initial(c: Copy): State {
  const w1 = newWeek(50, c, "Nordlog");
  w1.days[1] = { kind: "consulting", label: "Nordlog" };
  const w2 = newWeek(51, c, "Nordlog");
  w2.days[1] = { kind: "consulting", label: "Nordlog" };
  return { weeks: [w1, w2, newWeek(52, c, "Nordlog")], day: 0, invoiced: 24600, toast: null, seq: 0 };
}

const fmt = (n: number, locale: "da" | "en") =>
  locale === "da" ? `${n.toLocaleString("da-DK")} kr.` : `DKK ${n.toLocaleString("en-GB")}`;

/** Ét skridt i fortællingen. Hver hverdag har sin hændelse; efter fredag ruller ugen videre. */
function step(s: State, c: Copy, locale: "da" | "en"): State {
  const seq = s.seq + 1;
  const weeks: Week[] = s.weeks.map((w) => ({ ...w, days: w.days.map((d) => ({ ...d, fresh: false, glow: false })) }));
  const cycle = Math.floor(seq / 6);
  const phase = seq % 6;
  const toast = (t: Omit<Toast, "id">): Toast => ({ ...t, id: seq });

  // Fase 0: ugen ruller videre. Øverste uge forlader kalenderen, en ny kommer til.
  if (phase === 0) {
    const last = weeks[weeks.length - 1];
    const next = last.n === 52 ? 1 : last.n + 1;
    const client = CLIENTS[cycle % CLIENTS.length];
    return {
      ...s,
      seq,
      day: 0,
      weeks: [...weeks.slice(1), { ...newWeek(next, c, client), days: newWeek(next, c, client).days.map((d) => ({ ...d, fresh: true })) }],
      toast: toast({ tone: "cyan", title: c.newWeek, text: c.newWeekText(client, next) }),
    };
  }

  const day = phase - 1; // mandag..fredag
  let t: Toast | null = null;

  if (day === 0) {
    // Nyt match lander på den ledige dag i sidste uge.
    const last = weeks[weeks.length - 1];
    const i = last.days.findIndex((d) => d.kind === "open");
    if (i >= 0) {
      const frac = cycle % 2 === 0;
      const pick = frac ? FRACTIONAL[1] : { label: CLIENTS[(cycle + 1) % CLIENTS.length], short: undefined };
      last.days[i] = { kind: frac ? "fractional" : "consulting", label: pick.label, short: pick.short, fresh: true };
      const who = pick.label.split(" · ")[0];
      t = toast({ tone: "cyan", title: c.match(88 + (cycle % 3) * 3), text: c.matchText(who, frac ? c.roles.fractional : c.roles.consulting) });
    }
  } else if (day === 1) {
    // Tid godkendes på forrige uges konsulentdage.
    const prev = weeks[0];
    const idx = prev.days.map((d, i) => (d.kind === "consulting" && !d.approved ? i : -1)).filter((i) => i >= 0);
    idx.forEach((i) => (prev.days[i].approved = true));
    if (idx.length) t = toast({ tone: "violet", title: c.approved, text: c.approvedText(prev.days[idx[0]].label, prev.n, idx.length) });
  } else if (day === 2) {
    const prev = weeks[0];
    const days = prev.days.filter((d) => d.kind === "consulting" && d.approved).length || 1;
    const amount = days * RATE;
    t = toast({ tone: "green", title: c.paid, text: c.paidText(prev.days[0].label, fmt(amount, locale)) });
    return { ...s, seq, day, weeks, invoiced: s.invoiced + amount, toast: t };
  } else if (day === 3) {
    weeks[1].days[3].glow = true;
    t = toast({ tone: "lilac", title: c.milestone(EQUITY), text: c.milestones[cycle % c.milestones.length] });
  } else {
    t = toast({ tone: "muted", title: c.friday, text: c.fridayText });
  }
  return { ...s, seq, day, weeks, toast: t };
}

function useCountUp(value: number, active: boolean) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (!active) {
      from.current = value;
      setShown(value);
      return;
    }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const run = (now: number) => {
      const p = Math.min(1, (now - start) / 900);
      const e = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(a + (value - a) * e));
      if (p < 1) raf = requestAnimationFrame(run);
      else from.current = value;
    };
    raf = requestAnimationFrame(run);
    return () => cancelAnimationFrame(raf);
  }, [value, active]);
  return shown;
}

export function LiveWeek({ locale }: { locale: "da" | "en" }) {
  const c = COPY[locale];
  const [s, setS] = useState<State>(() => initial(c));
  const [motion, setMotion] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) {
      // Stillestående: vis første match, så billedet stadig fortæller historien.
      setS((x) => step(x, c, locale));
      return;
    }
    setMotion(true);
    let visible = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    const sync = () => {
      const run = visible && document.visibilityState === "visible";
      if (run && !timer) timer = setInterval(() => setS((x) => step(x, c, locale)), TICK);
      if (!run && timer) {
        clearInterval(timer);
        timer = undefined;
      }
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      sync();
    });
    if (ref.current) io.observe(ref.current);
    document.addEventListener("visibilitychange", sync);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
      if (timer) clearInterval(timer);
    };
  }, [c, locale]);

  const invoiced = useCountUp(s.invoiced, motion);
  const booked = s.weeks.flatMap((w) => w.days).filter((d) => d.kind !== "free" && d.kind !== "open").length;
  const today = s.weeks[1];

  return (
    <div ref={ref} className="card relative overflow-hidden px-4 pb-5 pt-4 sm:px-[22px] sm:pt-5">
      <p className="sr-only">{c.sr}</p>
      <div aria-hidden>
        <div className="flex items-center justify-between gap-3 text-[13px]">
          <b className="text-ink">{c.title}</b>
          <span className="flex items-center gap-2 text-ink-3">
            <i className={cn("size-2 rounded-full bg-success", motion && "live-dot")} />
            <span key={`${today.n}-${s.day}`} className={cn("num", motion && "live-fade")}>
              {c.week} {today.n} · {c.days[s.day]}
            </span>
          </span>
        </div>

        <div className="relative mt-3.5 h-11 sm:mt-4">
          {s.toast && (
            <div
              key={s.toast.id}
              className={cn(
                "absolute inset-0 flex items-center gap-3 rounded-xl border border-line bg-white/[0.04] px-3.5",
                motion && "live-toast",
              )}
            >
              <i className={cn("size-2 shrink-0 rounded-full", TONE[s.toast.tone])} />
              <div className="min-w-0 truncate text-[12.5px] leading-tight max-sm:whitespace-normal">
                <b className="text-[13px] text-ink">{s.toast.title}</b> <span className="text-ink-3">· {s.toast.text}</span>
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 grid grid-cols-[30px_repeat(5,minmax(0,1fr))] gap-1 sm:grid-cols-[52px_repeat(5,minmax(0,1fr))] sm:gap-1.5">
          <div />
          {c.short.map((d) => (
            <div key={d} className="pb-0.5 text-[10px] font-semibold text-ink-3 sm:text-xs">
              {d}
            </div>
          ))}
          {s.weeks.map((w, wi) => (
            <div key={w.n} className="contents">
              <div className="flex items-center text-[10px] leading-tight text-ink-3 sm:text-xs">
                <span className="max-sm:hidden">{c.week}&nbsp;</span>
                <span className="sm:hidden">{c.week.slice(0, 1)}</span>
                {w.n}
              </div>
              {w.days.map((d, di) => (
                <div
                  key={`${di}-${d.kind}-${d.label}`}
                  className={cn(
                    "relative flex h-[34px] items-center whitespace-nowrap rounded-lg border border-line px-1 text-[10px] font-semibold transition-shadow duration-500 sm:h-10 sm:rounded-[10px] sm:px-2 sm:text-xs",
                    KIND_CLASS[d.kind],
                    wi === 1 && di === s.day && "ring-2 ring-cyan ring-inset",
                    d.glow && "shadow-[0_0_0_2px_rgba(201,189,255,.7),0_0_22px_rgba(110,59,255,.6)]",
                    motion && d.fresh && (w.days.every((x) => x.fresh) ? "live-row" : "live-pop"),
                    d.kind === "open" && motion && "live-open",
                  )}
                >
                  <span className="truncate">
                    {d.short ? (
                      <>
                        <span className="sm:hidden">{d.short}</span>
                        <span className="max-sm:hidden">{d.label}</span>
                      </>
                    ) : (
                      d.label
                    )}
                  </span>
                  {d.approved && (
                    <span className={cn("absolute -right-1.5 -top-1.5 grid size-3.5 place-items-center rounded-full bg-success text-space shadow-[0_0_0_3px_var(--color-surface)] sm:size-[18px]", motion && "live-check")}>
                      <svg viewBox="0 0 24 24" className="size-2.5 sm:size-3" fill="none" stroke="currentColor" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20 6 9 17l-5-5" />
                      </svg>
                    </span>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-3 border-t sm:gap-x-10 border-line pt-4">
          <div>
            <div className="text-xs text-ink-3">{c.invoiced}</div>
            <div className="num mt-0.5 text-lg font-extrabold sm:text-xl tracking-[-0.02em] text-ink">{fmt(invoiced, locale)}</div>
          </div>
          <div>
            <div className="text-xs text-ink-3">{c.booked}</div>
            <div className="num mt-0.5 text-lg font-extrabold sm:text-xl tracking-[-0.02em] text-ink">
              {booked} {c.of} 15
            </div>
          </div>
          <div>
            <div className="text-xs text-ink-3">{c.equity}</div>
            <div className="mt-0.5 text-lg font-extrabold sm:text-xl tracking-[-0.02em] text-ink">{c.equityValue}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
