"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function TabNav({ items, base }: { items: { href: string; label: string; badge?: number }[]; base: string }) {
  const path = usePathname();
  return (
    <nav className="mb-8 flex gap-1 overflow-x-auto border-b border-line">
      {items.map((i) => {
        const active = i.href === base ? path === base : path.startsWith(i.href);
        return (
          <Link
            key={i.href}
            href={i.href}
            className={`flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm ${active ? "border-violet text-ink" : "border-transparent text-ink-3 hover:text-ink"}`}
          >
            {i.label}
            {i.badge ? <span className="grad-bg rounded-full px-1.5 text-[10px] font-bold text-white">{i.badge}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
