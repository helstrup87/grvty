"use client";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Check, Plus, Star, X } from "lucide-react";
import { saveSkills } from "@/app/(app)/onboarding/actions";
import { cn } from "@/components/ui";

const MAX_TOP = 5;

/**
 * Kompetencer med top 5. Bekræftede står som udfyldte chips (stjerne = top 5),
 * AI-forslag står stiplede og bliver først rigtige, når de trykkes på. Alt gemmes med det samme.
 */
export function SkillEditor({ skills: initSkills, top: initTop, suggestions: initSug }: { skills: string[]; top: string[]; suggestions: string[] }) {
  const t = useTranslations("onboarding.skills");
  const [skills, setSkills] = useState(initSkills);
  const [top, setTop] = useState(initTop.filter((s) => initSkills.includes(s)));
  const [sug, setSug] = useState(initSug);
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(false);

  const commit = (next: { skills?: string[]; top?: string[]; sug?: string[] }) => {
    const s = next.skills ?? skills;
    const tp = (next.top ?? top).filter((x) => s.includes(x));
    const sg = next.sug ?? sug;
    setSkills(s);
    setTop(tp);
    setSug(sg);
    setSaved(false);
    start(async () => {
      await saveSkills({ skills: s, top: tp, suggestions: sg });
      setSaved(true);
    });
  };

  const has = (v: string) => skills.some((s) => s.toLowerCase() === v.toLowerCase());
  const add = () => {
    const v = draft.trim().replace(/\s+/g, " ").slice(0, 60);
    setDraft("");
    if (!v || has(v)) return;
    commit({ skills: [...skills, v], sug: sug.filter((s) => s.toLowerCase() !== v.toLowerCase()) });
  };
  const toggleTop = (s: string) => {
    if (top.includes(s)) return commit({ top: top.filter((x) => x !== s) });
    if (top.length >= MAX_TOP) return setNote(t("topFull"));
    setNote(null);
    commit({ top: [...top, s] });
  };
  const ordered = [...top, ...skills.filter((s) => !top.includes(s))];

  return (
    <div>
      {ordered.length === 0 ? (
        <p className="text-[13px] text-ink-4">{t("empty")}</p>
      ) : (
        <ul className="flex flex-wrap gap-1.5">
          {ordered.map((s) => {
            const isTop = top.includes(s);
            return (
              <li
                key={s}
                className={cn(
                  "inline-flex h-[30px] items-center gap-1 rounded-full border pl-1.5 pr-1 text-[12.5px] font-medium text-ink",
                  isTop ? "border-transparent bg-gradient-to-br from-violet-tile to-deep" : "border-line-2 bg-surface-2",
                )}
              >
                <button
                  type="button"
                  onClick={() => toggleTop(s)}
                  aria-pressed={isTop}
                  aria-label={`${isTop ? t("unstar") : t("star")}: ${s}`}
                  title={isTop ? t("unstar") : t("star")}
                  className="grid h-6 w-6 place-items-center rounded-full hover:bg-white/10"
                >
                  <Star size={12} className={isTop ? "fill-current text-ice" : "text-ink-4"} aria-hidden />
                </button>
                <span>{s}</span>
                <button
                  type="button"
                  onClick={() => commit({ skills: skills.filter((x) => x !== s) })}
                  aria-label={t("remove", { skill: s })}
                  className="grid h-6 w-6 place-items-center rounded-full text-ink-4 hover:bg-white/10 hover:text-ink"
                >
                  <X size={12} aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {sug.length > 0 && (
        <div className="mt-4">
          <div className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-[12px] font-semibold text-lilac">{t("suggestions")}</span>
            <span className="text-[12px] text-ink-4">{t("suggestionsHint")}</span>
            <button
              type="button"
              onClick={() => commit({ skills: [...skills, ...sug.filter((s) => !has(s))], sug: [] })}
              className="ml-auto text-[12.5px] font-semibold text-lilac hover:text-ink"
            >
              {t("acceptAll")}
            </button>
          </div>
          <ul className="flex flex-wrap gap-1.5">
            {sug.map((s) => (
              <li key={s} className="inline-flex h-[30px] items-center rounded-full border-[1.5px] border-dashed border-lilac/55 text-[12.5px] font-medium text-lilac">
                <button
                  type="button"
                  onClick={() => commit({ skills: has(s) ? skills : [...skills, s], sug: sug.filter((x) => x !== s) })}
                  aria-label={t("accept", { skill: s })}
                  className="inline-flex h-full items-center gap-1.5 rounded-l-full pl-1.5 pr-1 hover:text-ink"
                >
                  <span className="grid h-[18px] w-[18px] place-items-center rounded-full bg-lilac/15">
                    <Check size={11} aria-hidden />
                  </span>
                  {s}
                </button>
                <button
                  type="button"
                  onClick={() => commit({ sug: sug.filter((x) => x !== s) })}
                  aria-label={t("dismiss", { skill: s })}
                  className="grid h-full w-7 place-items-center rounded-r-full opacity-60 hover:opacity-100"
                >
                  <X size={12} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-3 flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add();
            }
          }}
          maxLength={60}
          placeholder={t("addPh")}
          aria-label={t("addPh")}
          className="input h-10 flex-1"
        />
        <button type="button" onClick={add} className="btn-secondary h-10 px-4 text-[13px]" disabled={!draft.trim()}>
          <Plus size={14} aria-hidden /> {t("add")}
        </button>
      </div>
      <p className="mt-2 min-h-[18px] text-[12px] text-ink-4" aria-live="polite">
        {note ?? (pending ? t("saving") : saved ? t("saved") : "")}
      </p>
    </div>
  );
}
