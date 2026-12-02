import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { auth } from "@/lib/auth";
import { Logo } from "@/components/ui";
import { LocaleSwitcher } from "@/components/locale-switcher";

const copy = {
  da: {
    hero: "Den rette konsulent. Lige når du har brug for det.",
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
    hero: "The right consultant. Right when you need it.",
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
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col px-6 py-8">
      <header className="flex items-center justify-between">
        <Logo />
        <LocaleSwitcher />
      </header>
      <section className="flex flex-1 flex-col justify-center py-20">
        <div className="mb-4 text-xs font-semibold uppercase tracking-[0.25em] text-lilac">{c.pilot}</div>
        <h1 className="max-w-3xl text-5xl font-bold leading-tight sm:text-6xl">
          <span className="grad-text">{c.hero}</span>
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-ink-3">{c.sub}</p>
        <div className="mt-10">
          <Link href="/login" className="btn-primary px-7 py-3 text-base">
            {c.cta}
          </Link>
        </div>
        <div className="mt-20 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {c.points.map(([t, d]) => (
            <div key={t} className="card">
              <h3 className="font-semibold">{t}</h3>
              <p className="mt-2 text-sm text-ink-3">{d}</p>
            </div>
          ))}
        </div>
      </section>
      <footer className="flex flex-wrap gap-4 border-t border-line pt-6 text-xs text-ink-4">
        <span>Work freely. Create together. Share the value.</span>
        <Link href="/legal/TERMS" className="hover:text-ink">Vilkår / Terms</Link>
        <Link href="/legal/PRIVACY" className="hover:text-ink">Privatliv / Privacy</Link>
        <Link href="/legal/COOKIES" className="hover:text-ink">Cookies</Link>
      </footer>
    </main>
  );
}
