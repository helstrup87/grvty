"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

/** Global search trigger (⌘K / Ctrl+K). Opens a palette that searches via /search. */
export function CommandPalette({ placeholder, hint, shortcuts }: { placeholder: string; hint: string; shortcuts: { label: string; href: string }[] }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        dialog.current?.showModal();
        setTimeout(() => input.current?.focus(), 0);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const go = (href: string) => {
    dialog.current?.close();
    setQ("");
    router.push(href);
  };
  return (
    <>
      <button
        type="button"
        onClick={() => {
          dialog.current?.showModal();
          setTimeout(() => input.current?.focus(), 0);
        }}
        className="flex h-[38px] w-full max-w-[420px] items-center gap-2.5 rounded-xl border border-line bg-surface px-3 text-left text-sm text-ink-4 hover:border-line-2"
      >
        <Search size={17} strokeWidth={1.7} />
        <span className="truncate">{placeholder}</span>
        <span className="ml-auto hidden rounded-md border border-line-2 px-1.5 text-[11px] text-ink-3 sm:inline">⌘K</span>
      </button>
      <dialog
        ref={dialog}
        className="mx-auto mt-[12vh] w-[min(560px,calc(100vw-32px))] rounded-[18px] border border-line-2 bg-surface-2 p-0 text-ink-2 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.8)] backdrop:bg-space/70 backdrop:backdrop-blur-sm"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current?.close();
        }}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (q.trim()) go(`/search?q=${encodeURIComponent(q.trim())}`);
          }}
          className="flex items-center gap-3 border-b border-line px-4"
        >
          <Search size={18} strokeWidth={1.7} className="text-ink-4" />
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={placeholder}
            className="h-14 w-full bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-4"
          />
        </form>
        <div className="p-2">
          <div className="px-3 pb-1 pt-2 text-xs font-semibold text-ink-4">{hint}</div>
          {shortcuts.map((s) => (
            <button key={s.href} type="button" onClick={() => go(s.href)} className="flex w-full items-center rounded-lg px-3 py-2 text-left text-sm text-ink-2 hover:bg-surface-3 hover:text-ink">
              {s.label}
            </button>
          ))}
        </div>
      </dialog>
    </>
  );
}
