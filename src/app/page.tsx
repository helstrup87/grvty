import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { auth } from "@/lib/auth";
import { Logo, Mark } from "@/components/ui";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { BrandOrbit } from "@/components/brand-orbit";
import { ScoreRing } from "@/components/ds/score-ring";
import { LiveWeek } from "@/components/landing/live-week";
import { Reveal } from "@/components/landing/reveal";
import { FlowOrbit } from "@/components/landing/flow-orbit";

/** Forsiden følger tegnefladen "Forside" i designmodellen (porteføljekarriere, tagline spor 1). */
const copy = {
  da: {
    nav: [
      ["#portefolje", "Porteføljekarriere"],
      ["#spor", "Fire spor"],
      ["#forlob", "Sådan virker det"],
    ],
    login: "Log ind",
    hero: "Én karriere.",
    keyword: "Mange kredsløb.",
    sub: "Grvty samler dit arbejdsliv: konsulentopgaver, fractional-roller og ejerandele i startups. Lavt gebyr, klare aftaler og AI, der tager det tunge arbejde. Du godkender.",
    cta: "Ansøg om optagelse",
    how: "Sådan virker det",
    pilot: "Pilot · kurateret fællesskab",
    what: ["Hvad er en", "porteføljekarriere?"],
    whatText: "Et arbejdsliv sammensat af flere spor i stedet for ét job. Du vælger blandingen af opgaver, roller og ejerskab – og ændrer den, når livet ændrer sig.",
    pillars: [
      ["Indtægt", "fra konsulentopgaver og fractional-roller."],
      ["Ejerskab", "i de startups, du tror på."],
      ["Frihed", "til at sige nej, holde fri og vælge næste spor."],
    ],
    week: ["Din uge", "er din portefølje."],
    weekText: "Matches lander på de ledige dage, tid bliver godkendt, og betalingerne tikker ind, mens du arbejder. Grvty holder styr på helheden.",
    legend: [
      ["day-consulting", "Konsulentopgave"],
      ["day-fractional", "Fractional-rolle"],
      ["day-equity", "Ejerandel"],
      ["day-open", "Ledig"],
      ["day-free", "Fri"],
    ],
    tracks: ["Fire spor.", "Ét sted."],
    trackItems: [
      ["day-consulting", "Konsulentopgaver", "Afgrænsede opgaver med klart scope, pris og varighed."],
      ["day-fractional", "Fractional-roller", "Fast rolle et par dage om ugen – CFO, CTO, CMO – hos flere på én gang."],
      ["day-equity", "Ejerandele", "Arbejd for en andel i en startup. Ikke indkomst – værdien er usikker og kan være 0."],
      ["day-open", "Skab opgaver", "Åbn døren for andre og få en aftalt referral-belønning, når opgaven lander."],
    ],
    match: ["Lad det rigtige arbejde", "finde dig."],
    matchText: "Fortæl Grvty, hvad du vil: spor, dage, pris og hvilke opgaver der giver mening. AI matcher på dine vilkår, og du vælger.",
    matchCard: { title: "Prisstrategi · fractional CCO", meta: "2 dage/uge · 6 måneder · fra januar", tags: ["Passer til dine dage", "Inden for din pris"] },
    skip: ["Det, du", "slipper for."],
    skipText: "En porteføljekarriere skal bruges på arbejdet, ikke på alt det omkring det.",
    fee: { label: "Eksempel · dagspris", you: "8.200 kr.", toYou: "til dig", fee: "+ 246 kr. Grvty-gebyr (3 %)", note: "Kunden betaler 8.446 kr. Ingen skjult avance." },
    skipItems: [
      ["Salg", "Match frem for kold kanvas. Opgaverne kommer til dig på dine vilkår."],
      ["Bureauavance", "3 % oven i din sats. Du beholder hele din dagspris."],
      ["Uklare aftaler", "Ét fælles SoW med scope, pris og regler for ændringer."],
      ["Fakturering", "Tid godkendes, og fakturagrundlaget laves for dig."],
    ],
    flow: ["Fra idé", "til betaling."],
    flowText: "Hver opgave følger de samme syv trin. Du ser altid, hvor den er, og hvad der venter.",
    steps: [
      { name: "Scope", text: "Beskriv behovet. AI hjælper med at skærpe opgave, pris og varighed, før nogen bruger tid på det." },
      { name: "Match", text: "Grvty foreslår de bedste profiler og viser, hvorfor de matcher. Begge parter siger ja." },
      { name: "Team", text: "Én specialist eller et hold, hvor hver har sin rolle og sin sats." },
      { name: "SoW", text: "Ét fælles Statement of Work med scope, pris og regler for ændringer. Godkendt af begge." },
      { name: "Aktiv", text: "Arbejdet er i gang. Ændringer håndteres efter de regler, I har aftalt." },
      { name: "Tid", text: "Tiden registreres løbende og godkendes af kunden." },
      { name: "Betalt", text: "Fakturagrundlaget laves for dig, og pengene lander. Forløbet er slut." },
    ],
    stepOf: "Trin {n} af {total}: {step}",
    chooseStep: "Vælg et trin",
    close: ["Du er", "tyngdepunktet."],
    closeText: "Grvty er et kurateret fællesskab i pilotfasen. Ansøg, og fortæl os om dine spor.",
    tagline: "Arbejd frit. Del værdien.",
    legal: [
      ["/legal/TERMS", "Vilkår"],
      ["/legal/PRIVACY", "Privatliv"],
      ["/legal/COOKIES", "Cookies"],
    ],
  },
  en: {
    nav: [
      ["#portefolje", "Portfolio career"],
      ["#spor", "Four tracks"],
      ["#forlob", "How it works"],
    ],
    login: "Sign in",
    hero: "One career.",
    keyword: "Many orbits.",
    sub: "Grvty brings your working life together: consulting work, fractional roles and equity in startups. A low fee, clear agreements and AI that does the heavy lifting. You approve.",
    cta: "Apply to join",
    how: "How it works",
    pilot: "Pilot · curated community",
    what: ["What is a", "portfolio career?"],
    whatText: "A working life made of several tracks instead of one job. You choose the mix of work, roles and ownership – and change it when life changes.",
    pillars: [
      ["Income", "from consulting work and fractional roles."],
      ["Ownership", "in the startups you believe in."],
      ["Freedom", "to say no, take time off and choose your next track."],
    ],
    week: ["Your week", "is your portfolio."],
    weekText: "Matches land on your open days, time gets approved and payments come in while you work. Grvty keeps track of the whole.",
    legend: [
      ["day-consulting", "Consulting"],
      ["day-fractional", "Fractional role"],
      ["day-equity", "Equity"],
      ["day-open", "Open"],
      ["day-free", "Off"],
    ],
    tracks: ["Four tracks.", "One place."],
    trackItems: [
      ["day-consulting", "Consulting work", "Defined engagements with clear scope, price and duration."],
      ["day-fractional", "Fractional roles", "A standing role a few days a week – CFO, CTO, CMO – with several companies at once."],
      ["day-equity", "Equity stakes", "Work for a stake in a startup. Not income – the value is uncertain and may be zero."],
      ["day-open", "Create work", "Open the door for others and receive an agreed referral reward when the work lands."],
    ],
    match: ["Let the right work", "find you."],
    matchText: "Tell Grvty what you want: tracks, days, rate and the kind of work that makes sense. AI matches on your terms, and you choose.",
    matchCard: { title: "Pricing strategy · fractional CCO", meta: "2 days/week · 6 months · from January", tags: ["Fits your days", "Within your rate"] },
    skip: ["What you", "leave behind."],
    skipText: "A portfolio career should be spent on the work, not on everything around it.",
    fee: { label: "Example · day rate", you: "DKK 8,200", toYou: "to you", fee: "+ DKK 246 Grvty fee (3 %)", note: "The client pays DKK 8,446. No hidden markup." },
    skipItems: [
      ["Sales", "Matching instead of cold outreach. Work comes to you on your terms."],
      ["Agency markup", "3 % on top of your rate. You keep your full day rate."],
      ["Vague agreements", "One shared SoW with scope, price and change rules."],
      ["Invoicing", "Time is approved, and the invoice basis is prepared for you."],
    ],
    flow: ["From idea", "to payment."],
    flowText: "Every engagement follows the same seven steps. You always see where it is and what is waiting for you.",
    steps: [
      { name: "Scope", text: "Describe the need. AI helps sharpen the work, price and duration before anyone spends time on it." },
      { name: "Match", text: "Grvty suggests the best profiles and shows why they match. Both sides say yes." },
      { name: "Team", text: "One specialist or a team where everyone has their own role and rate." },
      { name: "SoW", text: "One shared Statement of Work with scope, price and change rules. Approved by both." },
      { name: "Active", text: "The work is under way. Changes follow the rules you agreed on." },
      { name: "Time", text: "Time is logged as you go and approved by the client." },
      { name: "Paid", text: "The invoice basis is prepared for you, and the money lands. The engagement is done." },
    ],
    stepOf: "Step {n} of {total}: {step}",
    chooseStep: "Choose a step",
    close: ["You are the", "centre of gravity."],
    closeText: "Grvty is a curated community in its pilot phase. Apply, and tell us about your tracks.",
    tagline: "Work freely. Share the value.",
    legal: [
      ["/legal/TERMS", "Terms"],
      ["/legal/PRIVACY", "Privacy"],
      ["/legal/COOKIES", "Cookies"],
    ],
  },
};

const h2 = "text-[28px] font-extrabold leading-[1.08] tracking-[-0.04em] sm:text-[40px] lg:text-[44px]";
const lead = "mt-3.5 text-[17px] leading-relaxed text-ink-3";
const section = "border-t border-line py-14 sm:py-24 lg:py-28";

export default async function Home() {
  const session = await auth();
  if (session?.user) redirect("/dashboard");
  const locale = (await getLocale()) as "da" | "en";
  const c = copy[locale];
  return (
    <main className="space-stage min-h-screen">
      <BrandOrbit
        stars
        className="right-[-320px] top-[60px] w-[1180px] max-lg:right-[-420px] max-sm:right-[-300px] max-sm:top-[40px] max-sm:w-[620px] max-sm:opacity-60"
      />
      <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8 lg:px-12">
        <header className="flex items-center justify-between gap-4 py-6">
          <Logo />
          <nav className="flex items-center gap-5 text-[13px] text-ink-3">
            {c.nav.map(([href, label]) => (
              <a key={href} href={href} className="hover:text-ink max-md:hidden">
                {label}
              </a>
            ))}
            <LocaleSwitcher />
            <Link href="/login" className="btn-secondary">
              {c.login}
            </Link>
          </nav>
        </header>

        <section className="pb-20 pt-16 sm:pb-32 sm:pt-28 lg:pt-36">
          <h1 className="max-w-[820px] text-[44px] font-extrabold leading-[1.02] tracking-[-0.05em] sm:text-[68px] lg:text-[84px]">
            {c.hero} <span className="kw">{c.keyword}</span>
          </h1>
          <p className="mt-6 max-w-[600px] text-[17px] leading-relaxed text-ink-2 sm:text-xl">{c.sub}</p>
          <div className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-3.5">
            <Link href="/login" className="btn-primary h-12 px-7 text-base">
              {c.cta}
            </Link>
            <a href="#forlob" className="text-sm font-semibold text-ink hover:text-lilac">
              {c.how} →
            </a>
            <span className="text-[13px] text-ink-3">{c.pilot}</span>
          </div>
        </section>

        <section id="portefolje" className={`${section} scroll-mt-6`}>
          <Reveal className="grid items-start gap-10 md:grid-cols-2">
            <div>
              <h2 className={h2}>
                {c.what[0]} <span className="kw">{c.what[1]}</span>
              </h2>
              <p className={`${lead} max-w-[520px]`}>{c.whatText}</p>
            </div>
            <ol className="flex flex-col gap-4 text-base">
              {c.pillars.map(([t, d], i) => (
                <li key={t} className="flex gap-4">
                  <b className="num text-ice">0{i + 1}</b>
                  <span>
                    <b className="text-ink">{t}</b> {d}
                  </span>
                </li>
              ))}
            </ol>
          </Reveal>
        </section>

        <section className={section}>
          <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
            <Reveal>
              <h2 className={h2}>
                {c.week[0]} <span className="kw">{c.week[1]}</span>
              </h2>
              <p className={`${lead} max-w-[460px]`}>{c.weekText}</p>
              <ul className="mt-5 flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] text-ink-3">
                {c.legend.map(([cls, label]) => (
                  <li key={label} className="flex items-center gap-1.5">
                    <i className={`size-3 rounded-[3px] border border-line ${cls}`} />
                    {label}
                  </li>
                ))}
              </ul>
            </Reveal>
            <LiveWeek locale={locale} />
          </div>
        </section>

        <section id="spor" className={`${section} scroll-mt-6`}>
          <h2 className={h2}>
            {c.tracks[0]} <span className="kw">{c.tracks[1]}</span>
          </h2>
          <Reveal className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {c.trackItems.map(([cls, t, d]) => (
              <div key={t} className="card">
                <i className={`block size-7 rounded-lg border border-line ${cls}`} />
                <h3 className="mt-4 text-[17px] font-bold">{t}</h3>
                <p className="mt-1.5 text-sm text-ink-3">{d}</p>
              </div>
            ))}
          </Reveal>
        </section>

        <section className={section}>
          <Reveal className="grid items-center gap-10 md:grid-cols-2">
            <div>
              <h2 className={h2}>
                {c.match[0]} <span className="kw">{c.match[1]}</span>
              </h2>
              <p className={`${lead} max-w-[480px]`}>{c.matchText}</p>
            </div>
            <div className="card grid grid-cols-[auto_minmax(0,1fr)] items-center gap-[18px]">
              <ScoreRing score={91} size={64} />
              <div>
                <div className="font-bold text-ink">{c.matchCard.title}</div>
                <div className="mt-0.5 text-[13px] text-ink-3">{c.matchCard.meta}</div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {c.matchCard.tags.map((t) => (
                    <span key={t} className="inline-flex h-[22px] items-center rounded-full border border-success/45 px-2.5 text-[11.5px] font-semibold text-success">
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </Reveal>
        </section>

        <section className={section}>
          <div className="grid gap-10 md:grid-cols-2">
            <Reveal>
              <h2 className={h2}>
                {c.skip[0]} <span className="kw">{c.skip[1]}</span>
              </h2>
              <p className={`${lead} max-w-[420px]`}>{c.skipText}</p>
              <div className="card mt-7 px-[22px] py-5">
                <div className="text-[13px] text-ink-3">{c.fee.label}</div>
                <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3.5 gap-y-1.5">
                  <b className="num text-[30px] tracking-[-0.03em] text-ink">{c.fee.you}</b>
                  <span className="text-ink-3">{c.fee.toYou}</span>
                  <span className="font-semibold text-lilac">{c.fee.fee}</span>
                </div>
                <div className="mt-1 text-[13px] text-ink-3">{c.fee.note}</div>
              </div>
            </Reveal>
            <Reveal as="ol">
              {c.skipItems.map(([t, d]) => (
                <li key={t} className="grid grid-cols-[28px_minmax(0,1fr)] gap-3 border-t border-line py-[18px]">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" className="mt-0.5 text-ice" aria-hidden>
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                  <div>
                    <s className="font-semibold text-ink-4">{t}</s>
                    <div className="mt-0.5 text-ink-3">{d}</div>
                  </div>
                </li>
              ))}
            </Reveal>
          </div>
        </section>

        <section id="forlob" className={`${section} scroll-mt-6`}>
          <h2 className={h2}>
            {c.flow[0]} <span className="kw">{c.flow[1]}</span>
          </h2>
          <p className={`${lead} max-w-[520px]`}>{c.flowText}</p>
          <div className="mt-10 sm:mt-14">
            <FlowOrbit steps={c.steps} stepOf={c.stepOf} choose={c.chooseStep} />
          </div>
        </section>

        <section className="border-t border-line py-20 text-center sm:py-32">
          <Reveal className="flex flex-col items-center">
            <Mark className="h-9" />
            <h2 className="mt-6 text-[36px] font-extrabold leading-[1.04] tracking-[-0.045em] sm:text-[56px]">
              {c.close[0]} <span className="kw">{c.close[1]}</span>
            </h2>
            <p className="mt-4 max-w-[480px] text-[17px] text-ink-3">{c.closeText}</p>
            <Link href="/login" className="btn-primary mt-8 h-12 px-7 text-base">
              {c.cta}
            </Link>
          </Reveal>
        </section>

        <footer className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-line pb-9 pt-6 text-[13px] text-ink-3">
          <span className="font-semibold text-ink-2">{c.tagline}</span>
          {c.legal.map(([href, label]) => (
            <Link key={href} href={href} className="hover:text-ink">
              {label}
            </Link>
          ))}
        </footer>
      </div>
    </main>
  );
}
