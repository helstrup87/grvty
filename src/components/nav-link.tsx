"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function NavLink({ href, children, badge, icon, match }: { href: string; children: ReactNode; badge?: number; icon?: ReactNode; match?: string[] }) {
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
      {badge ? <span className="ml-auto rounded-full bg-violet px-1.5 text-[11px] font-bold leading-[18px] text-white">{badge}</span> : null}
    </Link>
  );
}

/** Bottom navigation on small screens. */
export function BottomLink({ href, children, icon, match }: { href: string; children: ReactNode; icon: ReactNode; match?: string[] }) {
  const path = usePathname();
  const active = [href, ...(match ?? [])].some((p) => path === p || path.startsWith(p + "/"));
  return (
    <Link href={href} className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[10.5px] ${active ? "text-ink" : "text-ink-4"}`}>
      {icon}
      {children}
    </Link>
  );
}
