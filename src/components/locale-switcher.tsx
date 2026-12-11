import { getLocale } from "next-intl/server";
import { setLocale } from "@/lib/locale-actions";

const NAMES = { da: "Dansk", en: "English" } as const;

/** Sprogvalg. `block` giver et segment i fuld bredde med sprognavne (mobilens Mere-ark). */
export async function LocaleSwitcher({ block }: { block?: boolean } = {}) {
  const locale = await getLocale();
  if (block) {
    return (
      <form action={setLocale} className="flex rounded-xl border border-line bg-surface p-[3px]">
        {(["da", "en"] as const).map((l) => (
          <button
            key={l}
            name="locale"
            value={l}
            aria-pressed={l === locale}
            className={`h-[38px] flex-1 rounded-[9px] text-[13px] font-semibold ${l === locale ? "bg-surface-3 text-ink" : "text-ink-3"}`}
          >
            {NAMES[l]}
          </button>
        ))}
      </form>
    );
  }
  return (
    <form action={setLocale} className="flex gap-1 rounded-full border border-line p-0.5 text-xs">
      {(["da", "en"] as const).map((l) => (
        <button
          key={l}
          name="locale"
          value={l}
          className={`rounded-full px-2.5 py-1 uppercase ${l === locale ? "bg-surface-2 text-ink" : "text-ink-3 hover:text-ink"}`}
        >
          {l}
        </button>
      ))}
    </form>
  );
}
