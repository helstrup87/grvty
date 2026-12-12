import { getTranslations } from "next-intl/server";
import { setTheme } from "@/lib/theme-actions";
import { THEMES, type Theme } from "@/lib/theme";

/** Lille forhåndsvisning af et tema, tegnet med temaets egne tokens. */
function Preview({ theme }: { theme: "dark" | "light" }) {
  return (
    <span data-theme={theme} className="flex h-full flex-1 flex-col gap-1 bg-space p-1.5">
      <span className="h-1.5 w-1/2 rounded-full bg-ink-4" />
      <span className="flex flex-1 flex-col gap-1 rounded-md border border-line bg-surface p-1">
        <span className="h-1 w-3/4 rounded-full bg-ink-3" />
        <span className="h-1 w-1/2 rounded-full grad-bg" />
      </span>
    </span>
  );
}

/**
 * Temavalg: Mørk (standard), Lys eller Følg system.
 * `block` giver et segment i fuld bredde (mobilens Mere-ark); ellers tre fliser med forhåndsvisning (Konto).
 */
export async function ThemeSwitcher({ current, block }: { current: Theme; block?: boolean }) {
  const t = await getTranslations("common.themes");
  if (block) {
    return (
      <form action={setTheme} className="flex rounded-xl border border-line bg-surface p-[3px]">
        {THEMES.map((th) => (
          <button
            key={th}
            name="theme"
            value={th}
            aria-pressed={th === current}
            className={`h-[38px] flex-1 rounded-[9px] text-[13px] font-semibold ${th === current ? "bg-surface-3 text-ink" : "text-ink-3"}`}
          >
            {t(th)}
          </button>
        ))}
      </form>
    );
  }
  return (
    <form action={setTheme} className="grid max-w-lg grid-cols-3 gap-2.5 sm:gap-3">
      {THEMES.map((th) => {
        const on = th === current;
        return (
          <button
            key={th}
            name="theme"
            value={th}
            aria-pressed={on}
            className={`flex flex-col gap-2 rounded-2xl border p-2 text-left transition ${
              on ? "border-transparent bg-surface-2 ring-2 ring-cyan" : "border-line bg-surface hover:border-line-2"
            }`}
          >
            <span className="flex h-16 overflow-hidden rounded-[10px] border border-line">
              {th === "system" ? (
                <>
                  <Preview theme="dark" />
                  <Preview theme="light" />
                </>
              ) : (
                <Preview theme={th} />
              )}
            </span>
            <span className="flex items-center gap-1.5 px-1 text-[13px] font-semibold text-ink">
              <span className={`grid h-3.5 w-3.5 place-items-center rounded-full border ${on ? "border-cyan" : "border-line-2"}`}>
                {on && <span className="h-1.5 w-1.5 rounded-full bg-cyan" />}
              </span>
              {t(th)}
            </span>
          </button>
        );
      })}
    </form>
  );
}
