"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState, type ReactNode } from "react";
import { LayoutGrid } from "lucide-react";

export type SheetItem = { href: string; label: string; icon: ReactNode; badge?: number; match?: string[] };
export type SheetGroup = { title: string; items: SheetItem[] };

function isActive(path: string, href: string, match?: string[]) {
  return [href, ...(match ?? [])].some((p) => path === p || (p !== "/dashboard" && path.startsWith(p + "/")));
}

/**
 * "Mere" på mobil: et ark, der glider op nedefra over en dæmpet baggrund.
 * Lukker ved sideskift, Escape og tryk på baggrunden.
 */
export function MoreSheet({
  label,
  groups,
  language,
  languageLabel,
  theme,
  themeLabel,
  cta,
}: {
  label: string;
  groups: SheetGroup[];
  language: ReactNode;
  languageLabel: string;
  theme?: ReactNode;
  themeLabel?: string;
  cta?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const id = useId();
  const active = groups.some((g) => g.items.some((i) => isActive(path, i.href, i.match)));

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-[3px] whitespace-nowrap text-[11px] ${
          open || active ? "text-ink [&>svg]:text-cyan-ink" : "text-ink-4"
        }`}
      >
        <LayoutGrid size={22} strokeWidth={1.7} />
        {label}
      </button>
      {open && (
        <>
          <div aria-hidden className="sheet-scrim fixed inset-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 bg-space/60" onClick={() => setOpen(false)} />
          <div
            id={id}
            role="dialog"
            aria-label={label}
            className="sheet-up fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom)+1px)] z-20 max-h-[75vh] overflow-y-auto rounded-t-3xl border border-b-0 border-line-2 bg-surface-2 px-4 pb-4 pt-2.5 shadow-[0_-24px_48px_-12px_rgba(0,0,0,0.7)]"
          >
            <div className="mx-auto mb-1 h-[5px] w-10 rounded-full bg-line-2" />
            {groups.map((g) => (
              <div key={g.title}>
                <div className="mx-1 mb-1.5 mt-3 text-[11px] font-semibold text-ink-4">{g.title}</div>
                <div className="grid grid-cols-3 gap-2">
                  {g.items.map((i) => {
                    const on = isActive(path, i.href, i.match);
                    return (
                      <Link
                        key={i.href}
                        href={i.href}
                        aria-current={on ? "page" : undefined}
                        className={`relative flex h-[72px] flex-col items-center justify-center gap-1.5 rounded-[14px] px-1 text-center text-xs leading-tight [&>svg]:text-lilac ${
                          on ? "bg-surface-3 text-ink ring-2 ring-cyan" : "bg-surface-3 text-ink"
                        }`}
                      >
                        {i.icon}
                        <span className="line-clamp-2">{i.label}</span>
                        {i.badge ? (
                          <span className="absolute right-2 top-2 min-w-[18px] rounded-full bg-violet px-1 text-[10.5px] font-bold leading-[18px] text-white">
                            {i.badge}
                          </span>
                        ) : null}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
            <div className="mx-1 mb-1.5 mt-3 text-[11px] font-semibold text-ink-4">{languageLabel}</div>
            {language}
            {theme && (
              <>
                <div className="mx-1 mb-1.5 mt-3 text-[11px] font-semibold text-ink-4">{themeLabel}</div>
                {theme}
              </>
            )}
            {cta && <div className="mt-4">{cta}</div>}
          </div>
        </>
      )}
    </>
  );
}
