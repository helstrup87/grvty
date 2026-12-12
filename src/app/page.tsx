import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { auth } from "@/lib/auth";
import { Logo, Mark } from "@/components/ui";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { LiveWeek } from "@/components/landing/live-week";
import { Reveal } from "@/components/landing/reveal";
import { FlowOrbit } from "@/components/landing/flow-orbit";
import { PlatformAtom } from "@/components/landing/platform-atom";

/** Forsiden følger tegnefladen "Forside: markedsplads" i designmodellen (kurateret markedsplads for vidensarbejde). */
const copy = {
  da: {
    nav: [
      ["#markedsplads", "Sådan virker det"],
      ["#tillid", "Tillid"],
      ["#saelgere", "For sælgere"],
      ["#kobere", "For købere"],
    ],
    login: "Log ind",
    hero: "Vidensarbejde.",
    keyword: "Handlet direkte.",
    sub: "Grvty er den kuraterede markedsplads, hvor virksomheder finder specialister, og specialister finder arbejde, der passer. Klare aftaler, 3 % i gebyr, ingen avance.",
    cta: "Ansøg om adgang",
    how: "Sådan virker det",
    pilot: "Pilot · kurateret markedsplads",
    roleNote: "Du vælger, om du køber, sælger eller begge dele, når du er optaget.",
    atom: { center: "Grvty", buyer: "Køber", seller: "Sælger" },
    sides: ["To sider.", "Én aftale."],
    sidesText: "Køberen får vidensarbejdet løst. Sælgeren sælger sin viden direkte. Begge ser det samme forløb og de samme tal.",
    buyer: {
      kicker: "Som køber",
      title: "Få vidensarbejdet løst.",
      items: [
        ["Beskriv behovet.", "AI hjælper med scope, varighed og budget."],
        ["Få godkendte profiler.", "Matches med begrundelse. I siger begge ja."],
        ["Ét fælles SoW.", "Scope, pris og regler for ændringer."],
        ["Godkend tid ugevis.", "Intet godkendes automatisk."],
        ["Én faktura.", "Sælgerens sats + 3 %. Ingen avance."],
      ],
    },
    seller: {
      kicker: "Som sælger",
      title: "Sælg din viden direkte.",
      items: [
        ["Sæt dine vilkår.", "Spor, dage og pris. Du vælger opgaverne."],
        ["Opgaver finder dig.", "Match frem for kold kanvas."],
        ["Ét fælles SoW.", "Klar aftale, før arbejdet starter."],
        ["Registrér tid.", "Køberen godkender, du får besked."],
        ["Pengene lander.", "Du beholder hele din dagspris."],
      ],
    },
    trust: ["Kurateret,", "ikke kaotisk."],
    trustText: "En markedsplads for vidensarbejde handler om tillid. Derfor er Grvty lukket, og reglerne er de samme for begge sider.",
    fee: { label: "Eksempel · dagspris", you: "8.200 kr.", toYou: "til sælgeren", fee: "+ 246 kr. Grvty-gebyr (3 %)", note: "Køberen betaler 8.446 kr. Ingen skjult avance." },
    trustItems: [
      ["Alle er godkendt", "Købere og sælgere optages, før de kan handle. Kurateret i piloten."],
      ["Verificeret omdømme", "Feedback kommer kun fra leverancer, der er gennemført og betalt."],
      ["Fortroligt, når det skal være", "Fortrolige opgaver og søgninger. Identitet deles først efter gensidigt ja."],
      ["Samme tal for begge", "Sælgerens sats + 3 % i gebyr. Begge ser det samme regnestykke."],
    ],
    flow: ["Fra behov", "til betaling."],
    flowText: "Hver opgave følger de samme syv trin. Køber og sælger ser det samme forløb, og hvad der venter.",
    steps: [
      { name: "Scope", text: "Beskriv behovet. AI hjælper med at skærpe opgave, pris og varighed, før nogen bruger tid på det." },
      { name: "Match", text: "Grvty foreslår de bedste profiler og viser, hvorfor de matcher. Begge parter siger ja." },
      { name: "Team", text: "Én specialist eller et hold, hvor hver har sin rolle og sin sats." },
      { name: "SoW", text: "Ét fælles Statement of Work med scope, pris og regler for ændringer. Godkendt af begge." },
      { name: "Aktiv", text: "Arbejdet er i gang. Ændringer håndteres efter de regler, I har aftalt." },
      { name: "Tid", text: "Tiden registreres løbende og godkendes af køberen." },
      { name: "Betalt", text: "Fakturagrundlaget laves for dig, og pengene lander. Forløbet er slut." },
    ],
    stepOf: "Trin {n} af {total}: {step}",
    chooseStep: "Vælg et trin",
    forSellers: "For sælgere",
    sellerHead: ["Én karriere.", "Mange kredsløb."],
    sellerText: "Sammensæt dit arbejdsliv af flere spor. Matches lander på de ledige dage, tid bliver godkendt, og betalingerne tikker ind, mens du arbejder.",
    legend: [
      ["day-consulting", "Konsulentopgave"],
      ["day-fractional", "Fractional-rolle"],
      ["day-equity", "Ejerandel"],
      ["day-open", "Ledig"],
      ["day-free", "Fri"],
    ],
    trackItems: [
      ["day-consulting", "Konsulentopgaver", "Afgrænsede opgaver med klart scope, pris og varighed."],
      ["day-fractional", "Fractional-roller", "Fast rolle et par dage om ugen – CFO, CTO, CMO – hos flere på én gang."],
      ["day-equity", "Ejerandele", "Arbejd for en andel i en startup. Ikke indkomst – værdien er usikker og kan være 0."],
      ["day-open", "Skab opgaver", "Åbn døren for andre og få en aftalt referral-belønning, når opgaven lander."],
    ],
    forBuyers: "For købere",
    buyerHead: ["Det rigtige hold.", "Uden bureauet."],
    buyerText: "Køb specialister direkte. Du betaler sælgerens sats + 3 %, og du ser altid forbruget mod budgettet.",
    buyItems: [
      ["Afgrænsede opgaver", "Fx prisstrategi, ERP-efterløb eller due diligence, med klart scope og pris."],
      ["Fractional-roller", "CFO, CTO eller CMO et par dage om ugen."],
      ["Et helt team", "Flere specialister med hver sin rolle og sats i ét SoW."],
      ["Budget i hånden", "Forbrug mod budget, ugevis godkendelse og ét fakturagrundlag."],
    ],
    close: ["Vidensarbejde.", "Handlet direkte."],
    closeText: "Grvty er i pilot og optager købere og sælgere løbende. Ansøg, og fortæl os, hvad du vil købe eller sælge.",
    tagline: "Arbejdet kredser om dig.",
    legal: [
      ["/legal/TERMS", "Vilkår"],
      ["/legal/PRIVACY", "Privatliv"],
      ["/legal/COOKIES", "Cookies"],
    ],
  },
  en: {
    nav: [
      ["#markedsplads", "How it works"],
      ["#tillid", "Trust"],
      ["#saelgere", "For sellers"],
      ["#kobere", "For buyers"],
    ],
    login: "Sign in",
    hero: "Knowledge work.",
    keyword: "Traded directly.",
    sub: "Grvty is the curated marketplace where companies find specialists, and specialists find work that fits. Clear agreements, a 3 % fee, no markup.",
    cta: "Apply for access",
    how: "How it works",
    pilot: "Pilot · curated marketplace",
    roleNote: "You choose whether you buy, sell or both once you are accepted.",
    atom: { center: "Grvty", buyer: "Buyer", seller: "Seller" },
    sides: ["Two sides.", "One agreement."],
    sidesText: "The buyer gets the knowledge work done. The seller sells their expertise directly. Both see the same process and the same numbers.",
    buyer: {
      kicker: "As a buyer",
      title: "Get the knowledge work done.",
      items: [
        ["Describe the need.", "AI helps with scope, duration and budget."],
        ["Get approved profiles.", "Matches with reasons. You both say yes."],
        ["One shared SoW.", "Scope, price and change rules."],
        ["Approve time weekly.", "Nothing is approved automatically."],
        ["One invoice.", "The seller's rate + 3 %. No markup."],
      ],
    },
    seller: {
      kicker: "As a seller",
      title: "Sell your expertise directly.",
      items: [
        ["Set your terms.", "Tracks, days and rate. You choose the work."],
        ["Work finds you.", "Matching instead of cold outreach."],
        ["One shared SoW.", "A clear agreement before the work starts."],
        ["Log time.", "The buyer approves, and you are notified."],
        ["The money lands.", "You keep your full day rate."],
      ],
    },
    trust: ["Curated,", "not chaotic."],
    trustText: "A marketplace for knowledge work is about trust. That is why Grvty is closed, and the rules are the same for both sides.",
    fee: { label: "Example · day rate", you: "DKK 8,200", toYou: "to the seller", fee: "+ DKK 246 Grvty fee (3 %)", note: "The buyer pays DKK 8,446. No hidden markup." },
    trustItems: [
      ["Everyone is approved", "Buyers and sellers are accepted before they can trade. Curated in the pilot."],
      ["Verified reputation", "Feedback only comes from work that was delivered and paid."],
      ["Confidential when it matters", "Confidential assignments and searches. Identity is shared only after a mutual yes."],
      ["The same numbers for both", "The seller's rate + 3 % fee. Both see the same calculation."],
    ],
    flow: ["From need", "to payment."],
    flowText: "Every engagement follows the same seven steps. Buyer and seller see the same process and what is waiting.",
    steps: [
      { name: "Scope", text: "Describe the need. AI helps sharpen the work, price and duration before anyone spends time on it." },
      { name: "Match", text: "Grvty suggests the best profiles and shows why they match. Both sides say yes." },
      { name: "Team", text: "One specialist or a team where everyone has their own role and rate." },
      { name: "SoW", text: "One shared Statement of Work with scope, price and change rules. Approved by both." },
      { name: "Active", text: "The work is under way. Changes follow the rules you agreed on." },
      { name: "Time", text: "Time is logged as you go and approved by the buyer." },
      { name: "Paid", text: "The invoice basis is prepared for you, and the money lands. The engagement is done." },
    ],
    stepOf: "Step {n} of {total}: {step}",
    chooseStep: "Choose a step",
    forSellers: "For sellers",
    sellerHead: ["One career.", "Many orbits."],
    sellerText: "Build your working life from several tracks. Matches land on your open days, time gets approved and payments come in while you work.",
    legend: [
      ["day-consulting", "Consulting"],
      ["day-fractional", "Fractional role"],
      ["day-equity", "Equity"],
      ["day-open", "Open"],
      ["day-free", "Off"],
    ],
    trackItems: [
      ["day-consulting", "Consulting work", "Defined engagements with clear scope, price and duration."],
      ["day-fractional", "Fractional roles", "A standing role a few days a week – CFO, CTO, CMO – with several companies at once."],
      ["day-equity", "Equity stakes", "Work for a stake in a startup. Not income – the value is uncertain and may be zero."],
      ["day-open", "Create work", "Open the door for others and receive an agreed referral reward when the work lands."],
    ],
    forBuyers: "For buyers",
    buyerHead: ["The right team.", "Without the agency."],
    buyerText: "Buy specialists directly. You pay the seller's rate + 3 %, and you always see spend against budget.",
    buyItems: [
      ["Defined assignments", "E.g. pricing strategy, ERP follow-up or due diligence, with clear scope and price."],
      ["Fractional roles", "A CFO, CTO or CMO a few days a week."],
      ["A whole team", "Several specialists, each with their own role and rate, in one SoW."],
      ["Budget in hand", "Spend against budget, weekly approval and one invoice basis."],
    ],
    close: ["Knowledge work.", "Traded directly."],
    closeText: "Grvty is in pilot and accepts buyers and sellers on a rolling basis. Apply, and tell us what you want to buy or sell.",
    tagline: "Work that orbits you.",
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
      <PlatformAtom
        labels={c.atom}
        className="right-[-20px] top-[10px] w-[880px] max-lg:right-[-320px] max-sm:right-[-250px] max-sm:top-[30px] max-sm:w-[560px] max-sm:opacity-60"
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
            <a href="#markedsplads" className="text-sm font-semibold text-ink hover:text-lilac">
              {c.how} →
            </a>
            <span className="text-[13px] text-ink-3">{c.pilot}</span>
          </div>
          <p className="mt-4 text-sm text-ink-4">{c.roleNote}</p>
        </section>

        <section id="markedsplads" className={`${section} scroll-mt-6`}>
          <h2 className={h2}>
            {c.sides[0]} <span className="kw">{c.sides[1]}</span>
          </h2>
          <p className={`${lead} max-w-[520px]`}>{c.sidesText}</p>
          <Reveal className="mt-9 grid gap-4 md:grid-cols-2">
            {([
              [c.buyer, "text-ice"],
              [c.seller, "text-lilac"],
            ] as const).map(([side, tone]) => (
              <div key={side.title} className="card">
                <div className={`text-[13px] font-semibold ${tone}`}>{side.kicker}</div>
                <h3 className="mb-3.5 mt-1.5 text-[22px] font-extrabold tracking-[-0.03em]">{side.title}</h3>
                <ol>
                  {side.items.map(([t, d], i) => (
                    <li key={t} className="flex gap-4 border-t border-line py-3.5">
                      <b className={`num ${tone}`}>0{i + 1}</b>
                      <span>
                        <b className="text-ink">{t}</b> <span className="text-ink-3">{d}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </Reveal>
        </section>

        <section id="tillid" className={`${section} scroll-mt-6`}>
          <div className="grid gap-10 md:grid-cols-2">
            <Reveal>
              <h2 className={h2}>
                {c.trust[0]} <span className="kw">{c.trust[1]}</span>
              </h2>
              <p className={`${lead} max-w-[420px]`}>{c.trustText}</p>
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
              {c.trustItems.map(([t, d]) => (
                <li key={t} className="grid grid-cols-[28px_minmax(0,1fr)] gap-3 border-t border-line py-[18px]">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" className="mt-0.5 text-ice" aria-hidden>
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                  <div>
                    <div className="font-bold text-ink">{t}</div>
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

        <section id="saelgere" className={`${section} scroll-mt-6`}>
          <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
            <Reveal>
              <div className="text-[13px] font-semibold text-lilac">{c.forSellers}</div>
              <h2 className={`${h2} mt-2`}>
                {c.sellerHead[0]} <span className="kw">{c.sellerHead[1]}</span>
              </h2>
              <p className={`${lead} max-w-[460px]`}>{c.sellerText}</p>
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

        <section id="kobere" className={`${section} scroll-mt-6`}>
          <div className="text-[13px] font-semibold text-ice">{c.forBuyers}</div>
          <h2 className={`${h2} mt-2`}>
            {c.buyerHead[0]} <span className="kw">{c.buyerHead[1]}</span>
          </h2>
          <p className={`${lead} max-w-[520px]`}>{c.buyerText}</p>
          <Reveal className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {c.buyItems.map(([t, d]) => (
              <div key={t} className="card">
                <i className="day-fractional block size-7 rounded-lg border border-line" />
                <h3 className="mt-4 text-[17px] font-bold">{t}</h3>
                <p className="mt-1.5 text-sm text-ink-3">{d}</p>
              </div>
            ))}
          </Reveal>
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
