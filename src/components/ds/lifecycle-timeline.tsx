import { getTranslations } from "next-intl/server";
import { FileText, Orbit, Users, FileCheck2, Briefcase, Clock, Coins } from "lucide-react";
import { LIFECYCLE } from "@/lib/lifecycle";
import { cn } from "@/components/ui";

const ICONS = [FileText, Orbit, Users, FileCheck2, Briefcase, Clock, Coins];

/** Horizontal lifecycle with per-step status; `attention` marks the step that needs action. */
export async function LifecycleTimeline({ index, notes, attention }: { index: number; notes: (string | null)[]; attention?: boolean }) {
  const t = await getTranslations("ds");
  const pct = (index / (LIFECYCLE.length - 1)) * 86;
  return (
    <section className="card">
      <h2 className="text-[15px] font-bold">{t("lifecycleTitle")}</h2>
      <ol className="relative mt-4 grid grid-cols-7">
        <span className="absolute left-[7%] right-[7%] top-[21px] h-0.5 bg-line-2" aria-hidden />
        <span className="grad-bg absolute left-[7%] top-[21px] h-0.5" style={{ width: `${pct}%` }} aria-hidden />
        {LIFECYCLE.map((s, i) => {
          const Icon = ICONS[i];
          const done = i < index;
          const cur = i === index;
          return (
            <li key={s} className="relative z-10 flex flex-col items-center gap-1 text-center text-xs" aria-current={cur ? "step" : undefined}>
              <span
                className={cn(
                  "mb-1.5 grid h-11 w-11 place-items-center rounded-full border",
                  done && "border-transparent bg-[#3a1fa8] text-white",
                  cur && (attention ? "border-2 border-cyan bg-space text-ice shadow-[0_0_0_6px_rgb(79_227_255/0.1)]" : "border-transparent bg-[#3a1fa8] text-white"),
                  !done && !cur && "border-line-2 bg-surface text-ink-4",
                )}
              >
                <Icon size={18} strokeWidth={1.7} />
              </span>
              <b className={cn("text-[13px] font-semibold", done || cur ? "text-ink" : "text-ink-3")}>{t(`steps.${s}`)}</b>
              <span className={cn("hidden px-1 sm:block", cur && attention ? "text-ice" : "text-ink-4")}>{notes[i] ?? ""}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
