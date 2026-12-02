import Link from "next/link";
import type { ReactNode } from "react";

export function cn(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function PageHeader({
  title,
  subtitle,
  actions,
  eyebrow,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  eyebrow?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <div className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-lilac">{eyebrow}</div>}
        <h1 className="text-3xl font-bold">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-sm text-ink-3">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ children, className, title, actions }: { children: ReactNode; className?: string; title?: ReactNode; actions?: ReactNode }) {
  return (
    <section className={cn("card", className)}>
      {(title || actions) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="text-base font-semibold">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

const badgeTones = {
  neutral: "border-line-2 bg-surface-2 text-ink-2",
  violet: "border-violet/40 bg-violet/15 text-lilac",
  cyan: "border-cyan/40 bg-cyan/10 text-cyan",
  pink: "border-pink/40 bg-pink/10 text-pink",
  green: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300",
  amber: "border-amber-400/40 bg-amber-400/10 text-amber-300",
} as const;

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: keyof typeof badgeTones }) {
  return (
    <span className={cn("inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium", badgeTones[tone])}>
      {children}
    </span>
  );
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

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line-2 p-8 text-center text-sm text-ink-3">
      <p>{children}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Notice({ children, tone = "violet" }: { children: ReactNode; tone?: "violet" | "pink" | "cyan" | "amber" }) {
  const tones = {
    violet: "border-violet/40 bg-violet/10 text-lilac",
    pink: "border-pink/40 bg-pink/10 text-pink",
    cyan: "border-cyan/40 bg-cyan/10 text-ice",
    amber: "border-amber-400/40 bg-amber-400/10 text-amber-200",
  };
  return <div className={cn("rounded-xl border px-4 py-3 text-sm", tones[tone])}>{children}</div>;
}

export function Stat({ label, value, hint }: { label: ReactNode; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="card">
      <div className="text-xs uppercase tracking-wider text-ink-3">{label}</div>
      <div className="mt-2 font-display text-2xl font-bold text-ink">{value}</div>
      {hint && <div className="mt-1 text-xs text-ink-4">{hint}</div>}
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

export function Logo({ className }: { className?: string }) {
  return <span className={cn("font-display text-2xl font-bold tracking-tight text-ink", className)}>grvty</span>;
}

export function ProvenanceBadge({ source, labels }: { source?: string; labels: { VERIFIED: string; AI: string; SELF: string } }) {
  if (source === "VERIFIED") return <Badge tone="green">{labels.VERIFIED}</Badge>;
  if (source === "AI") return <Badge tone="violet">{labels.AI}</Badge>;
  return <Badge>{labels.SELF}</Badge>;
}
