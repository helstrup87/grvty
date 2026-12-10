import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { auth } from "@/lib/auth";
import { Logo } from "@/components/ui";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { BrandOrbit } from "@/components/brand-orbit";

const copy = {
  da: {
    hero: "Den rette konsulent.",
    keyword: "Lige når du har brug for det.",
    sub: "Grvty er en børs for uafhængige specialister, virksomheder og dem, der skaber muligheder. AI hjælper med onboarding, scoping og matching – mennesker godkender.",
    cta: "Log ind eller ansøg",
    points: [
      ["Lavt gebyr", "3 % oven i konsulentens sats. Ingen skjult avance."],
      ["Alle kan skabe opgaver", "Den, der åbner døren, får en aftalt referral-belønning."],
      ["Klarhed før aftale", "AI-scoping og ét fælles Statement of Work med regler for ændringer."],
      ["Fortrolig søgning", "Udforsk muligheder uden at annoncere det. Identitet deles kun efter accept."],
    ],
    pilot: "Pilotversion · kurateret fællesskab",
  },
  en: {
    hero: "The right consultant.",
    keyword: "Right when you need it.",
    sub: "Grvty is an exchange for independent professionals, companies and the people who create opportunities. AI helps with onboarding, scoping and matching – people approve.",
    cta: "Sign in or apply",
    points: [
      ["Low fee", "3 % on top of the professional's rate. No hidden markup."],
      ["Anyone can create work", "Whoever opens the door receives an agreed referral reward."],
      ["Clarity before commitment", "AI scoping and one shared Statement of Work with change rules."],
      ["Confidential search", "Explore opportunities without announcing it. Identity shared only after acceptance."],
    ],
    pilot: "Pilot version · curated community",
  },
};

export default async function Home() {
  const session = await auth();
  if (session?.user) redirect("/dashboard");
  const locale = (await getLocale()) as "da" | "en";
  const c = copy[locale];
  return (
    <main className="space-stage flex min-h-screen flex-col">
      <BrandOrbit className="right-[-300px] top-[90px] w-[1120px] max-sm:right-[-300px] max-sm:top-[60px] max-sm:w-[620px] max-sm:opacity-60" />
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-6 py-8">
        <header className="flex items-center justify-between">
          <Logo />
          <LocaleSwitcher />
        </header>
        <section className="flex flex-1 flex-col justify-center py-20">
          <h1 className="max-w-3xl text-[44px] font-extrabold leading-[1.04] tracking-[-0.045em] sm:text-[68px]">
            {c.hero} <span className="kw">{c.keyword}</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-ink-2">{c.sub}</p>
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Link href="/login" className="btn-primary h-12 px-7 text-base">
              {c.cta}
            </Link>
            <span className="text-sm text-ink-3">{c.pilot}</span>
          </div>
          <ol className="mt-24 grid gap-px overflow-hidden rounded-[18px] border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {c.points.map(([t, d], i) => (
              <li key={t} className="bg-surface/90 p-5 backdrop-blur-[2px]">
                <span className="num text-sm font-bold text-ice">0{i + 1}</span>
                <h2 className="mt-3 font-bold text-ink">{t}</h2>
                <p className="mt-1.5 text-sm text-ink-3">{d}</p>
              </li>
            ))}
          </ol>
        </section>
        <footer className="flex flex-wrap gap-4 border-t border-line pt-6 text-xs text-ink-4">
          <span>Work freely. Create together. Share the value.</span>
          <Link href="/legal/TERMS" className="hover:text-ink">Vilkår / Terms</Link>
          <Link href="/legal/PRIVACY" className="hover:text-ink">Privatliv / Privacy</Link>
          <Link href="/legal/COOKIES" className="hover:text-ink">Cookies</Link>
        </footer>
      </div>
    </main>
  );
}
