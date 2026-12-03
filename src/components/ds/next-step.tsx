import Link from "next/link";
import type { ReactNode } from "react";
import { Clock, Orbit, FileCheck2, UserRound, Coins, ShieldCheck, Lock, MessageCircle, Building2 } from "lucide-react";
import { cn } from "@/components/ui";

const ICONS = { time: Clock, match: Orbit, sow: FileCheck2, profile: UserRound, money: Coins, verify: ShieldCheck, nda: Lock, message: MessageCircle, org: Building2 };
export type NextStepIcon = keyof typeof ICONS;

/** One row in a "Næste skridt" queue: icon, title, meta and exactly one action. */
export function NextStepRow({
  icon,
  title,
  meta,
  href,
  action,
  primary,
  tone = "violet",
  extra,
}: {
  icon: NextStepIcon;
  title: ReactNode;
  meta?: ReactNode;
  href: string;
  action: ReactNode;
  primary?: boolean;
  tone?: "violet" | "cyan" | "amber";
  extra?: ReactNode;
}) {
  const Icon = ICONS[icon];
  return (
    <div className="grid grid-cols-[36px_1fr_auto] items-center gap-3.5 border-t border-line py-3.5 first:border-t-0">
      <span
        className={cn(
          "grid h-9 w-9 place-items-center rounded-[11px]",
          tone === "violet" && "bg-surface-3 text-lilac",
          tone === "cyan" && "bg-cyan/10 text-ice",
          tone === "amber" && "bg-warning/10 text-warning",
        )}
      >
        <Icon size={18} strokeWidth={1.7} />
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2 font-semibold text-ink">
          {title}
          {extra}
        </div>
        {meta && <div className="mt-0.5 text-[12.5px] text-ink-4">{meta}</div>}
      </div>
      <Link href={href} className={primary ? "btn-primary" : "btn-secondary"}>
        {action}
      </Link>
    </div>
  );
}
