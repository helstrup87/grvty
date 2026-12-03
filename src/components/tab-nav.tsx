"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export interface TabItem {
  href: string;
  label: string;
  badge?: number;
  /** Extra routes that belong to this tab. */
  match?: string[];
  /** Sub-pages shown as pills under the tabs when this tab is active. */
  sub?: { href: string; label: string; badge?: number }[];
}

const isOn = (path: string, href: string, base: string) => (href === base ? path === base : path === href || path.startsWith(href + "/"));

export function TabNav({ items, base }: { items: TabItem[]; base: string }) {
  const path = usePathname();
  const active = items.find((i) => [i.href, ...(i.match ?? [])].some((h) => isOn(path, h, base)));
  return (
    <div className="mb-7">
      <nav className="flex gap-1 overflow-x-auto border-b border-line" aria-label="Faner">
        {items.map((i) => {
          const on = i === active;
          return (
            <Link
              key={i.href}
              href={i.href}
              aria-current={on ? "page" : undefined}
              className={`flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3.5 py-3 text-sm font-medium transition ${on ? "border-violet text-ink" : "border-transparent text-ink-3 hover:text-ink"}`}
            >
              {i.label}
              {i.badge ? <span className="rounded-full bg-violet px-1.5 text-[11px] font-bold leading-[18px] text-white">{i.badge}</span> : null}
            </Link>
          );
        })}
      </nav>
      {active?.sub && active.sub.length > 1 && (
        <div className="mt-4 inline-flex rounded-full border border-line bg-surface p-1">
          {active.sub.map((s) => {
            const on = isOn(path, s.href, base);
            return (
              <Link
                key={s.href}
                href={s.href}
                aria-current={on ? "page" : undefined}
                className={`flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium ${on ? "bg-surface-3 text-ink" : "text-ink-3 hover:text-ink"}`}
              >
                {s.label}
                {s.badge ? <span className="rounded-full bg-violet px-1.5 text-[10.5px] font-bold leading-4 text-white">{s.badge}</span> : null}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
