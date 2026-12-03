/**
 * Living styleguide (admin only). Every component here is the real one from the codebase,
 * so this page is the reference when making even small UI changes. See DESIGN.md.
 */
import { Check } from "lucide-react";
import { Badge, Card, Celebrate, Empty, Field, Notice, PageHeader, Stat } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { LifecycleRing } from "@/components/ds/lifecycle-ring";
import { LifecycleTimeline } from "@/components/ds/lifecycle-timeline";
import { ScoreRing } from "@/components/ds/score-ring";
import { BudgetBar } from "@/components/ds/budget-bar";
import { NextStepRow } from "@/components/ds/next-step";
import { WeekCalendar } from "@/components/ds/week-calendar";
import type { CalendarWeek, DayKind } from "@/lib/calendar";

const COLORS = [
  ["space", "#020207"],
  ["surface", "#0e0a22"],
  ["surface-2", "#15103a"],
  ["surface-3", "#1c1548"],
  ["violet", "#6e3bff"],
  ["cyan", "#4fe3ff"],
  ["lilac", "var(--color-lilac)"],
  ["ice", "var(--color-ice)"],
  ["pink", "var(--color-pink)"],
  ["success", "#5be3b0"],
  ["warning", "#ffc86b"],
  ["danger", "#ff6b8b"],
];

function demoWeeks(): CalendarWeek[] {
  const pattern: DayKind[][] = [
    ["consulting", "consulting", "consulting", "equity", "free"],
    ["consulting", "consulting", "consulting", "equity", "free"],
    ["consulting", "consulting", "open", "equity", "free"],
    ["off", "off", "off", "off", "off"],
  ];
  const mon = new Date();
  mon.setUTCDate(mon.getUTCDate() - ((mon.getUTCDay() + 6) % 7));
  return pattern.map((row, w) => {
    const start = new Date(mon.getTime() + w * 7 * 86400000);
    return {
      start,
      days: row.map((kind, d) => ({
        date: new Date(start.getTime() + d * 86400000),
        kind,
        label: kind === "consulting" ? "Nordlog" : kind === "equity" ? "Fable" : null,
        today: w === 0 && d === 2,
        matchScore: kind === "open" ? 91 : undefined,
      })),
    };
  });
}

function Section({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-4 border-t border-line py-8 lg:grid-cols-[240px_1fr]">
      <div>
        <h2 className="text-base font-bold">{title}</h2>
        <p className="mt-1 text-[13px] text-ink-4">{note}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

export default function Styleguide() {
  return (
    <div>
      <PageHeader title="Designsystem." keyword="Ét sprog overalt." subtitle="Levende reference: alt her er de rigtige komponenter. Regler og tokens står i DESIGN.md." />

      <Section title="Overskrifter" note="Hvid sætning + ét lilla nøgleord. Ingen eyebrows, ingen gradient-tekst.">
        <h1 className="text-[34px] font-extrabold tracking-[-0.035em]">
          Din tid. <span className="kw">Dine vilkår.</span>
        </h1>
        <p className="mt-2 text-sm text-ink-3">Brødtekst i ink-3. Tal bruger .num (tabulære cifre).</p>
      </Section>

      <Section title="Farver" note="Mørk grund, violet til handling, cyan til “nu”. Status-farver kun når de betyder noget.">
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {COLORS.map(([n, c]) => (
            <div key={n}>
              <div className="h-14 rounded-xl border border-line" style={{ background: c }} />
              <div className="mt-1.5 text-xs text-ink-3">{n}</div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Knapper" note="Én primær pr. område. Farlige handlinger bag bekræftelse.">
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn-primary"><Check size={16} /> Primær</button>
          <button className="btn-secondary">Sekundær</button>
          <button className="btn-ghost">Ghost</button>
          <button className="btn-danger">Farlig</button>
          <form>
            <SubmitButton className="btn-secondary" confirm="Sådan ser bekræftelsesdialogen ud. Den erstatter browserens confirm()." confirmTitle="Bekræft handling">
              Med bekræftelse
            </SubmitButton>
          </form>
        </div>
      </Section>

      <Section title="Badges og beskeder" note="Badges for status; Notice for systembeskeder; Celebrate kun ved milepæle.">
        <div className="flex flex-wrap gap-2">
          {(["neutral", "violet", "cyan", "pink", "green", "amber", "red"] as const).map((t) => (
            <Badge key={t} tone={t}>{t}</Badge>
          ))}
        </div>
        <div className="mt-4 grid gap-3">
          <Notice>AI foreslår – du godkender.</Notice>
          <Notice tone="amber">Standardskabelon – ikke juridisk rådgivning.</Notice>
          <Celebrate title="SoW er godkendt af alle parter.">Opgaven kan gå i gang.</Celebrate>
        </div>
      </Section>

      <Section title="Formularer" note="Labels i almindelig skrift (ikke versaler). Hjælpetekst under feltet.">
        <div className="grid max-w-lg gap-4">
          <Field label="Dagspris" hint="Timepris beregnes som dagspris ÷ 7,5.">
            <input className="input" defaultValue="8.200" />
          </Field>
        </div>
      </Section>

      <Section title="Tal" note="Stat til nøgletal. Beløb uden ,00.">
        <div className="grid grid-cols-3 gap-6">
          <Stat label="Forbrugt" value="82.000 kr." hint="20 % af budget" />
          <Stat label="Udbetalt" value="41.000 kr." tone="ice" />
          <Stat label="Gebyr" value="3 %" tone="lilac" />
        </div>
      </Section>

      <Section title="Forløb (signatur)" note="De 7 trin Scope → Betalt. Cyan ring = der venter noget på dig.">
        <div className="flex items-center gap-8">
          <div className="shrink-0"><LifecycleRing index={5} size={120} /></div>
          <div className="flex gap-3">
            <ScoreRing score={94} />
            <ScoreRing score={78} />
            <ScoreRing score={61} />
          </div>
        </div>
        <div className="mt-5">
          <LifecycleTimeline index={5} attention notes={["Godkendt 12. nov.", "3 kandidater", "Anna Holm", "v2 · godkendt", "Uge 4 af 14", "2 uger venter på dig", null]} />
        </div>
      </Section>

      <Section title="Budget og næste skridt" note="BudgetBar viser forbrug; NextStepRow har præcis én handling.">
        <BudgetBar pct={30} />
        <Card className="mt-5">
          <NextStepRow icon="time" title="Godkend uge 48 fra Anna Holm" meta="3 dage · indsendt i dag" href="#" action="Gennemse" primary />
          <NextStepRow icon="match" tone="cyan" title="Ny match: Prisstrategi" meta="Kunden er interesseret" href="#" action="Se match" />
        </Card>
      </Section>

      <Section title="Kalender (signatur)" note="Dagfliser: konsulent, startup/equity (stribet), fri, ledig med match, ikke tilgængelig.">
        <WeekCalendar weeks={demoWeeks()} />
      </Section>

      <Section title="Tomme tilstande" note="Lille ring, én sætning, én handling.">
        <Card>
          <Empty title="Ingen opgaver endnu" action={<button className="btn-primary">Bring en opgave ind</button>}>
            Opret en opgave, eller bring en mulighed ind for en kunde.
          </Empty>
        </Card>
      </Section>
    </div>
  );
}
