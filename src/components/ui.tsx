/**
 * Grvty base UI primitives. Follow DESIGN.md: headings are a white sentence plus one
 * lilac keyword, no eyebrow labels, no gradient text, status colours only where they mean something.
 */
import Link from "next/link";
import { useId, type ReactNode } from "react";
import { LOCKUP, MARK_BOX, MARK_D, MARK_GRADIENT, MARK_STROKE, WORDMARK_D } from "./brand-paths";

export function cn(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

/** Page title: `title` in white, optional `keyword` in lilac ("Din tid. Dine vilkår."). */
export function PageHeader({
  title,
  keyword,
  subtitle,
  actions,
  compact,
}: {
  title: ReactNode;
  keyword?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={cn(compact ? "mb-0" : "mb-5 sm:mb-7", "flex flex-col gap-3 sm:gap-4 sm:flex-row sm:items-end sm:justify-between")}>
      <div className="min-w-0">
        <h1 className="text-[22px] font-extrabold leading-[28px] tracking-[-0.03em] sm:text-[34px] sm:leading-tight sm:tracking-[-0.035em]">
          {title} {keyword && <span className="kw">{keyword}</span>}
        </h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-sm text-ink-3">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Card({
  children,
  className,
  title,
  actions,
  id,
}: {
  children: ReactNode;
  className?: string;
  title?: ReactNode;
  actions?: ReactNode;
  id?: string;
}) {
  return (
    <section id={id} className={cn("card", className)}>
      {(title || actions) && (
        <div className="mb-4 flex items-center gap-3">
          {title && <h2 className="text-base font-bold tracking-[-0.01em]">{title}</h2>}
          {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

const badgeTones = {
  neutral: "border-line-2 text-ink-2",
  violet: "border-violet/50 bg-violet/15 text-lilac",
  cyan: "border-cyan/45 bg-cyan/10 text-ice",
  pink: "border-pink/40 bg-pink/10 text-pink",
  green: "border-success/45 bg-success/10 text-success",
  amber: "border-warning/45 bg-warning/10 text-warning",
  red: "border-danger/45 bg-danger/10 text-danger",
} as const;
export type BadgeTone = keyof typeof badgeTones;

export function Badge({ children, tone = "neutral", className }: { children: ReactNode; tone?: BadgeTone; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[11.5px] font-semibold",
        badgeTones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Small count bubble used in navigation and tabs. */
export function Count({ n }: { n?: number }) {
  if (!n) return null;
  return <span className="ml-auto rounded-full bg-violet px-1.5 text-[11px] font-bold leading-[18px] text-white">{n}</span>;
}

export function Field({ label, children, hint, htmlFor }: { label: ReactNode; children: ReactNode; hint?: ReactNode; htmlFor?: string }) {
  return (
    <div>
      <label className="label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-ink-4">{hint}</p>}
    </div>
  );
}

/** Empty state: small ring, one sentence, one action. */
/**
 * Tom tilstand. `compact`: på mobil (under 640 px) en enkelt linje i stedet for den store
 * udgave, så en skærm højst har én stor tom tilstand.
 */
export function Empty({ children, action, title, compact }: { children: ReactNode; action?: ReactNode; title?: ReactNode; compact?: boolean }) {
  return (
    <>
      {compact && (
        <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-3 text-sm sm:hidden">
          <Mark className="h-3.5" />
          <p className="min-w-0 text-ink-3">
            {title && <span className="font-semibold text-ink">{title}{typeof title === "string" && /[.!?]$/.test(title) ? " " : ". "}</span>}
            {children}
          </p>
          {action && <div className="col-start-2">{action}</div>}
        </div>
      )}
      <EmptyFull action={action} title={title} className={compact ? "max-sm:hidden" : undefined}>
        {children}
      </EmptyFull>
    </>
  );
}

function EmptyFull({ children, action, title, className }: { children: ReactNode; action?: ReactNode; title?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-8 text-center", className)}>
      <Mark className="mb-3 h-[26px]" />
      {title && <div className="font-semibold text-ink">{title}</div>}
      <p className="max-w-sm text-sm text-ink-3">{children}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Notice({ children, tone = "violet" }: { children: ReactNode; tone?: "violet" | "pink" | "cyan" | "amber" | "green" }) {
  const tones = {
    violet: "border-violet/40 bg-violet/10 text-lilac",
    pink: "border-danger/40 bg-danger/10 text-danger",
    cyan: "border-cyan/40 bg-cyan/10 text-ice",
    amber: "border-warning/40 bg-warning/10 text-warning",
    green: "border-success/40 bg-success/10 text-success",
  };
  return <div className={cn("rounded-xl border px-4 py-3 text-sm", tones[tone])}>{children}</div>;
}

/** Brand moment: a short celebration with the ring (first match, approved SoW, payout). */
export function Celebrate({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="celebrate flex items-center gap-4 rounded-2xl border border-violet/40 bg-[linear-gradient(110deg,rgb(110_59_255/0.22),var(--color-surface)_60%)] px-5 py-4">
      <Mark className="h-[26px] shrink-0" />
      <div>
        <div className="font-bold text-ink">{title}</div>
        {children && <div className="text-sm text-ink-3">{children}</div>}
      </div>
    </div>
  );
}

export function Stat({ label, value, hint, tone }: { label: ReactNode; value: ReactNode; hint?: ReactNode; tone?: "ice" | "lilac" }) {
  return (
    <div>
      <div className="mb-1.5 text-xs text-ink-4">{label}</div>
      <div className={cn("num text-2xl font-extrabold sm:text-[30px] leading-none tracking-[-0.03em]", tone === "ice" ? "text-ice" : tone === "lilac" ? "text-lilac" : "text-ink")}>
        {value}
      </div>
      {hint && <div className="mt-1.5 text-xs text-ink-4">{hint}</div>}
    </div>
  );
}

export function Tabs({ items, active }: { items: { href: string; label: ReactNode; key: string }[]; active: string }) {
  return (
    <nav className="mb-6 flex gap-1 overflow-x-auto border-b border-line">
      {items.map((i) => (
        <Link
          key={i.key}
          href={i.href}
          className={cn(
            "whitespace-nowrap border-b-2 px-3 py-2.5 text-sm transition",
            i.key === active ? "border-violet text-ink" : "border-transparent text-ink-3 hover:text-ink",
          )}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}

function MarkGradient({ id }: { id: string }) {
  const g = MARK_GRADIENT;
  return (
    <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2}>
      <stop offset="0" stopColor="#6E3BFF" />
      <stop offset="1" stopColor="#4FE3FF" />
    </linearGradient>
  );
}

/**
 * Unikt gradient-id pr. forekomst. Et delt id bryder ringen, når den første forekomst ligger
 * i et skjult element (fx sidemenuen på mobil): browseren maler ikke en gradient fra display:none.
 */
function useGradientId(prefix: string) {
  return `${prefix}-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
}

/** Mærket: den åbne bane alene (tomme tilstande, fejringer). Højden sættes med className, bredden følger. */
export function Mark({ className }: { className?: string }) {
  const [x, y, w, h] = MARK_BOX;
  const g = useGradientId("grvty-mark-g");
  return (
    <svg viewBox={`${x} ${y} ${w} ${h}`} className={cn("w-auto", className)} aria-hidden>
      <defs>
        <MarkGradient id={g} />
      </defs>
      <path d={MARK_D} fill="none" stroke={`url(#${g})`} strokeWidth={MARK_STROKE.lockup} strokeLinecap="round" />
    </svg>
  );
}

/**
 * Vandret logo: mærke + ordmærke (Sora 500) som vektor. Skalerer med skriftstørrelsen (standard 21 px),
 * så `className="text-lg"` giver logoet i 18 px. Opbygning: designmodellen › Logo.
 */
export function Logo({ className }: { className?: string }) {
  const [, , , vbH] = LOCKUP.viewBox.split(" ").map(Number);
  const g = useGradientId("grvty-logo-g");
  return (
    <span className={cn("inline-flex text-[21px] text-(--wordmark)", className)}>
      <svg viewBox={LOCKUP.viewBox} style={{ height: `${vbH / LOCKUP.unitsPerEm}em`, width: "auto" }} role="img" aria-label="grvty">
        <defs>
          <MarkGradient id={g} />
        </defs>
        <g transform={`translate(${LOCKUP.markTx} ${LOCKUP.markTy}) scale(${LOCKUP.markScale})`}>
          <path d={MARK_D} fill="none" stroke={`url(#${g})`} strokeWidth={MARK_STROKE.lockup} strokeLinecap="round" />
        </g>
        <path transform={`translate(${LOCKUP.wordTx} 0)`} fill="currentColor" d={WORDMARK_D} />
      </svg>
    </span>
  );
}

export function ProvenanceBadge({ source, labels }: { source?: string; labels: { VERIFIED: string; AI: string; SELF: string } }) {
  if (source === "VERIFIED") return <Badge tone="green">{labels.VERIFIED}</Badge>;
  if (source === "AI") return <Badge tone="violet">{labels.AI}</Badge>;
  return <Badge>{labels.SELF}</Badge>;
}
