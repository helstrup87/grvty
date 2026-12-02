import { getLocale } from "next-intl/server";
import { setLocale } from "@/lib/locale-actions";

export async function LocaleSwitcher() {
  const locale = await getLocale();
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
