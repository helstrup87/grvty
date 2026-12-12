"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function NavLink({ href, children, badge, icon, match, extra }: { href: string; children: ReactNode; badge?: number; icon?: ReactNode; match?: string[]; extra?: ReactNode }) {
  const path = usePathname();
  const prefixes = [href, ...(match ?? [])];
  const active = prefixes.some((p) => path === p || (p !== "/dashboard" && path.startsWith(p + "/")));
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex h-9 items-center gap-2.5 rounded-[10px] px-3 text-sm font-medium transition ${
        active ? "bg-surface-3 text-ink" : "text-ink-3 hover:bg-surface hover:text-ink"
      }`}
    >
      {icon}
      <span className="truncate">{children}</span>
      {extra ? <span className="ml-auto flex">{extra}</span> : null}
      {badge ? <span className={`${extra ? "ml-1.5" : "ml-auto"} rounded-full bg-violet px-1.5 text-[11px] font-bold leading-[18px] text-white`}>{badge}</span> : null}
    </Link>
  );
}

/** Bundbjælken på mobil: ikon 22 px, etiket på én linje, trykflade mindst 56 px høj. */
export function BottomLink({ href, children, icon, match, badge }: { href: string; children: ReactNode; icon: ReactNode; match?: string[]; badge?: number }) {
  const path = usePathname();
  const active = [href, ...(match ?? [])].some((p) => path === p || (p !== "/dashboard" && path.startsWith(p + "/")));
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`relative flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-[3px] px-1 text-[11px] [&>svg]:size-[22px] ${
        active ? "text-ink [&>svg]:text-cyan-ink" : "text-ink-4"
      }`}
    >
      {icon}
      <span className="max-w-full truncate">{children}</span>
      {badge ? (
        <span className="absolute left-1/2 top-1.5 ml-1.5 min-w-[16px] rounded-full bg-violet px-1 text-center text-[10px] font-bold leading-4 text-white">{badge}</span>
      ) : null}
    </Link>
  );
}
