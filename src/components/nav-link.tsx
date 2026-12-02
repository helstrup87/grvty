"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function NavLink({ href, children, badge }: { href: string; children: ReactNode; badge?: number }) {
  const path = usePathname();
  const active = path === href || (href !== "/dashboard" && path.startsWith(href + "/")) || path === href;
  return (
    <Link
      href={href}
      className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm transition ${
        active ? "bg-surface-2 text-ink" : "text-ink-3 hover:bg-surface hover:text-ink"
      }`}
    >
      <span>{children}</span>
      {badge ? <span className="grad-bg rounded-full px-1.5 text-[10px] font-bold text-white">{badge}</span> : null}
    </Link>
  );
}
