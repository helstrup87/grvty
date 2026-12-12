import { getLocale, getTranslations } from "next-intl/server";
import type { ProfileExperience } from "@prisma/client";
import { Plus, Sparkles } from "lucide-react";
import {
  addExperienceResult,
  confirmExperience,
  deleteExperience,
  saveExperience,
} from "@/app/(app)/onboarding/actions";
import { SubmitButton } from "@/components/submit-button";
import { monthValue } from "@/lib/cv";
import { cn } from "@/components/ui";

export function sortExperiences<T extends Pick<ProfileExperience, "startDate" | "endDate" | "sortOrder">>(list: T[]) {
  const t = (d: Date | null, fallback: number) => (d ? d.getTime() : fallback);
  return [...list].sort(
    (a, b) => t(b.endDate, Infinity) - t(a.endDate, Infinity) || t(b.startDate, 0) - t(a.startDate, 0) || a.sortOrder - b.sortOrder,
  );
}

export async function formatPeriod(e: Pick<ProfileExperience, "startDate" | "endDate">, now: string) {
  const locale = await getLocale();
  const f = (d: Date) => d.toLocaleDateString(locale, { month: "short", year: "numeric", timeZone: "UTC" });
  if (!e.startDate && !e.endDate) return "";
  return `${e.startDate ? f(e.startDate) : "…"} – ${e.endDate ? f(e.endDate) : now}`;
}

async function RoleForm({ e }: { e?: ProfileExperience }) {
  const t = await getTranslations("onboarding.experience");
  const id = e?.id ?? "new";
  return (
    <form action={saveExperience} className="mt-3 grid gap-3 rounded-xl border border-line bg-space p-3.5">
      {e && <input type="hidden" name="id" value={e.id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor={`t-${id}`}>{t("titleLabel")}</label>
          <input id={`t-${id}`} name="title" required maxLength={160} defaultValue={e?.title ?? ""} className="input" />
        </div>
        <div>
          <label className="label" htmlFor={`o-${id}`}>{t("org")}</label>
          <input id={`o-${id}`} name="organisation" maxLength={160} defaultValue={e?.organisation ?? ""} className="input" />
        </div>
      </div>
      <div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <div>
          <label className="label" htmlFor={`s-${id}`}>{t("start")}</label>
          <input id={`s-${id}`} name="start" type="month" defaultValue={monthValue(e?.startDate)} className="input" />
        </div>
        <div>
          <label className="label" htmlFor={`e-${id}`}>{t("end")}</label>
          <input id={`e-${id}`} name="end" type="month" defaultValue={monthValue(e?.endDate)} className="input" />
        </div>
        <label className="flex h-11 items-center gap-2 text-[13px] text-ink-2">
          <input type="checkbox" name="current" defaultChecked={e ? !e.endDate : true} className="accent-violet" /> {t("current")}
        </label>
      </div>
      <div>
        <label className="label" htmlFor={`d-${id}`}>{t("description")}</label>
        <textarea id={`d-${id}`} name="description" rows={2} maxLength={2000} defaultValue={e?.description ?? ""} className="input h-auto py-2.5" />
      </div>
      <div>
        <label className="label" htmlFor={`r-${id}`}>{t("results")}</label>
        <textarea id={`r-${id}`} name="results" rows={3} defaultValue={e?.results.join("\n") ?? ""} className="input h-auto py-2.5" aria-describedby={`rh-${id}`} />
        <p id={`rh-${id}`} className="mt-1 text-[12px] text-ink-4">{t("resultsHint")}</p>
      </div>
      <label className="flex items-center gap-2 text-[13px] text-ink-2">
        <input type="checkbox" name="isCase" defaultChecked={e?.isCase ?? false} className="accent-violet" /> {t("isCase")}
        <span className="text-[12px] text-ink-4">{t("isCaseHint")}</span>
      </label>
      <div>
        <SubmitButton className="btn-primary h-10 text-[13px]">{t("save")}</SubmitButton>
      </div>
    </form>
  );
}

/** Erfaring som tidslinje. Ubekræftede AI-roller står stiplede, til sælgeren bekræfter eller retter dem. */
export async function RoleTimeline({ experiences }: { experiences: ProfileExperience[] }) {
  const t = await getTranslations("onboarding.experience");
  const roles = sortExperiences(experiences);
  const unconfirmed = roles.filter((r) => !r.confirmed).length;
  // Ét AI-spørgsmål ad gangen: den nyeste bekræftede rolle uden resultat.
  const ask = roles.find((r) => r.confirmed && r.results.length === 0);

  return (
    <div>
      {roles.length === 0 && <p className="mb-2 text-[13px] text-ink-4">{t("empty")}</p>}
      {unconfirmed > 1 && (
        <form action={confirmExperience} className="mb-2 flex flex-wrap items-center gap-3 text-[12.5px] text-ink-4">
          <input type="hidden" name="all" value="1" />
          {t("unconfirmed")}
          <SubmitButton className="font-semibold text-lilac hover:text-ink">{t("confirmAll")}</SubmitButton>
        </form>
      )}
      <ol>
        {await Promise.all(
          roles.map(async (r) => (
            <li key={r.id}>
              <div className="grid grid-cols-[14px_1fr] gap-3 py-2.5">
                <span
                  className={cn(
                    "mt-[5px] h-2.5 w-2.5 rounded-full",
                    r.confirmed ? "bg-violet shadow-[0_0_0_3px_rgba(110,59,255,0.25)]" : "border-[1.5px] border-dashed border-lilac",
                  )}
                  aria-hidden
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <b className="text-[14px] text-ink">{r.title}</b>
                    {r.isCase && <span className="rounded-full bg-cyan px-[7px] py-px text-[10.5px] font-bold text-space">{t("case")}</span>}
                    {!r.confirmed && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-lilac/40 px-2 py-px text-[11px] font-semibold text-lilac">
                        <Sparkles size={11} aria-hidden /> {t("ai")}
                      </span>
                    )}
                  </div>
                  <div className="text-[12px] text-ink-4">
                    {[r.organisation, await formatPeriod(r, t("now"))].filter(Boolean).join(" · ")}
                  </div>
                  {r.description && <p className="mt-1 text-[13px] text-ink-3">{r.description}</p>}
                  {r.results.length > 0 && (
                    <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[13px] text-ink-2">
                      {r.results.map((x, i) => (
                        <li key={i}>{x}</li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[12.5px]">
                    {!r.confirmed && (
                      <form action={confirmExperience}>
                        <input type="hidden" name="id" value={r.id} />
                        <SubmitButton className="font-semibold text-success hover:text-ink">{t("confirm")}</SubmitButton>
                      </form>
                    )}
                    <details className="group w-full [&:not([open])]:w-auto">
                      <summary className="cursor-pointer list-none font-semibold text-lilac hover:text-ink [&::-webkit-details-marker]:hidden">
                        <span className="group-open:hidden">{t("edit")}</span>
                        <span className="hidden group-open:inline">{t("cancel")}</span>
                      </summary>
                      <RoleForm e={r} />
                    </details>
                    <form action={deleteExperience}>
                      <input type="hidden" name="id" value={r.id} />
                      <SubmitButton className="text-ink-4 hover:text-pink" confirm={`${t("delete")}: ${r.title}?`} danger>
                        {t("delete")}
                      </SubmitButton>
                    </form>
                  </div>
                </div>
              </div>
              {ask?.id === r.id && (
                <form action={addExperienceResult} className="mb-2 ml-[26px] rounded-xl border border-violet/45 bg-violet/10 p-3 text-[13px] text-ink">
                  <input type="hidden" name="id" value={r.id} />
                  <div className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-semibold text-lilac">
                    <Sparkles size={12} aria-hidden /> {t("question.label")}
                  </div>
                  <label htmlFor={`q-${r.id}`}>{t("question.q", { role: r.title })}</label>
                  <div className="mt-2 flex gap-2">
                    <input id={`q-${r.id}`} name="result" required maxLength={300} placeholder={t("question.hint")} className="input h-10 flex-1" />
                    <SubmitButton className="btn-secondary h-10 px-4 text-[13px]">{t("question.add")}</SubmitButton>
                  </div>
                </form>
              )}
            </li>
          )),
        )}
      </ol>
      <details className="group mt-1">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-[13px] font-semibold text-lilac hover:text-ink [&::-webkit-details-marker]:hidden">
          <Plus size={14} aria-hidden /> {t("add")}
        </summary>
        <RoleForm />
      </details>
    </div>
  );
}
