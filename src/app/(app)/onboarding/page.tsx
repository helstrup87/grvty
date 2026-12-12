import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Check, Circle, Sparkles } from "lucide-react";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { requireUser } from "@/lib/session";
import { ensureProfile } from "@/lib/profile";
import { approveChecklist, cvDraft, cvStrength, hasDraft } from "@/lib/cv";
import { Card, Notice, PageHeader, cn } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { TermsEditorServer } from "@/components/profile/terms-editor-server";
import { ProfileCard } from "@/components/profile/profile-card";
import { CvStart } from "@/components/cv/cv-start";
import { SkillEditor } from "@/components/cv/skill-editor";
import { RoleTimeline } from "@/components/cv/role-timeline";
import { CvPreview } from "@/components/cv/cv-preview";
import { approveProfile, dismissDraft, rewriteIntro, saveBackground, saveDirection, saveIntro } from "./actions";

const STEPS = ["start", "cv", "terms", "approve"] as const;
type Step = (typeof STEPS)[number];
// Gamle links (før CV-byggeren) lander i "Dit CV".
const LEGACY: Record<string, Step> = { profile: "cv", interview: "cv" };

type Search = { step?: string; error?: string; found?: string; via?: string; view?: string; pane?: string; paste?: string };

function AiTag({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-lilac/40 px-2 py-px text-[11px] font-semibold text-lilac">
      <Sparkles size={11} aria-hidden /> {label}
    </span>
  );
}

function Section({ id, title, meta, children }: { id: string; title: string; meta?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6 rounded-2xl border border-line bg-surface px-[18px] py-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[15px] font-bold text-ink">{title}</h2>
        {meta && <span className="text-[12px] text-ink-4">{meta}</span>}
      </div>
      {children}
    </section>
  );
}

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await requireUser({ allowPending: true });
  if (user.applicationMessage === null && user.status !== "APPROVED") redirect("/welcome");
  const sp = await searchParams;
  const t = await getTranslations("onboarding");
  const tc = await getTranslations("common");
  const profile = await ensureProfile(user.id);
  const full = await db.consultantProfile.findUniqueOrThrow({
    where: { id: profile.id },
    include: { certifications: true, experiences: true },
  });
  const experiences = full.experiences;
  const draft = cvDraft(profile);
  const fresh = !profile.cvFileId && !profile.headline && experiences.length === 0 && profile.capabilities.length === 0 && !hasDraft(draft);
  const raw = LEGACY[sp.step ?? ""] ?? sp.step;
  const step: Step = (STEPS as readonly string[]).includes(raw ?? "") ? (raw as Step) : fresh ? "start" : "cv";
  const strength = cvStrength(profile, experiences);
  const checklist = approveChecklist(profile, experiences);
  const doneSteps: Record<Step, boolean> = {
    start: !fresh,
    cv: strength.score >= 4,
    terms: checklist.items.find((i) => i.key === "terms")!.done,
    approve: profile.status === "APPROVED",
  };
  const errorText: Record<string, string> = {
    "ai-disabled": tc("aiDisabled"),
    "ai-refused": t("errors.aiRefused"),
    "ai-failed": t("errors.aiFailed"),
    file: t("errors.file"),
    zip: t("errors.zip"),
    short: t("errors.short"),
    role: t("errors.role"),
    incomplete: t("errors.incomplete"),
  };
  const [roles, skills] = (sp.found ?? "").split("-").map(Number);
  const href = (q: Record<string, string | undefined>) => {
    const p = new URLSearchParams({ step: "cv" });
    for (const [k, v] of Object.entries({ view: sp.view, pane: sp.pane, ...q })) if (v) p.set(k, v);
    return `/onboarding?${p}`;
  };
  const preview = sp.pane === "preview";
  const anonymous = sp.view === "anon";
  const cases = experiences.filter((e) => e.confirmed && e.isCase).length;
  const bgDraft = Boolean(draft.industries || draft.education || draft.languages || draft.yearsExperience || draft.responsibilities);

  return (
    <div className={cn("mx-auto", step === "terms" ? "max-w-none" : step === "cv" ? "max-w-6xl" : "max-w-5xl")}>
      <div className="mb-7 flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <PageHeader compact title={t(`heads.${step}.title`)} keyword={t(`heads.${step}.keyword`)} subtitle={t(`heads.${step}.subtitle`)} />
        <ol className="flex flex-wrap items-center gap-2" aria-label={t("stepsLabel")}>
          {STEPS.map((s, i) => {
            const done = doneSteps[s];
            const cur = s === step;
            return (
              <li key={s} className="flex items-center gap-2">
                {i > 0 && <span className="h-px w-5 bg-line-2" aria-hidden />}
                <Link href={`/onboarding?step=${s}`} aria-current={cur ? "step" : undefined} className={cn("flex items-center gap-2 whitespace-nowrap text-[12.5px]", cur ? "text-ink" : "text-ink-4 hover:text-ink")}>
                  <span
                    className={cn(
                      "grid h-[22px] w-[22px] place-items-center rounded-full border text-[11px] font-bold",
                      done && !cur && "border-transparent bg-violet text-white",
                      cur && "border-transparent text-ink ring-2 ring-cyan",
                      !done && !cur && "border-line-2",
                    )}
                  >
                    {done && !cur ? <Check size={12} strokeWidth={3} /> : i + 1}
                  </span>
                  {t(`steps.${s}`)}
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
      {sp.error && (
        <div className="mb-6">
          <Notice tone="pink">{errorText[sp.error] ?? tc("error")}</Notice>
        </div>
      )}
      {!env.aiEnabled && step === "start" && (
        <div className="mb-6">
          <Notice tone="amber">{tc("aiDisabled")}</Notice>
        </div>
      )}

      {step === "start" && <CvStart pasteOpen={sp.paste === "1"} />}

      {step === "cv" && (
        <>
          {sp.found && Number.isFinite(roles) && (
            <div className="mb-5">
              <Notice tone="cyan">{t(sp.via === "linkedin" ? "foundLinkedin" : "found", { roles, skills: skills || 0 })}</Notice>
            </div>
          )}
          {/* Mobil: Redigér og Forhåndsvis som faner. Fra lg står de side om side. */}
          <div className="mb-4 inline-flex gap-0.5 rounded-full border border-line-2 p-[3px] lg:hidden">
            {(["edit", "preview"] as const).map((p) => {
              const on = (p === "preview") === preview;
              return (
                <Link key={p} href={href({ pane: p === "preview" ? "preview" : undefined })} scroll={false} aria-current={on ? "page" : undefined} className={cn("inline-flex h-8 items-center rounded-full px-4 text-[13px]", on ? "bg-surface-3 text-ink shadow-[inset_0_0_0_1px_rgba(110,59,255,0.6)]" : "text-ink-3")}>
                  {t(`tabs.${p}`)}
                </Link>
              );
            })}
          </div>
          <div className="grid items-start gap-6 lg:grid-cols-[1.25fr_1fr]">
            <div className={cn("min-w-0 space-y-3", preview && "hidden lg:block")}>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[14px] border border-line bg-surface px-4 py-3 text-[13px] text-ink-3">
                <span className="flex gap-1" aria-hidden>
                  {strength.items.map((i) => (
                    <i key={i.key} className={cn("h-1.5 w-[26px] rounded-[3px]", i.done ? "bg-gradient-to-r from-violet to-cyan" : "bg-surface-3")} />
                  ))}
                </span>
                <span>
                  <b className="text-ink">{t("strength.label", { score: strength.score, total: strength.total })}</b>{" "}
                  {strength.next ? t(`strength.next.${strength.next}`) : t("strength.done")}
                </span>
                <details className="w-full text-[12.5px]">
                  <summary className="cursor-pointer text-ink-4 hover:text-ink">{t("strength.show")}</summary>
                  <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                    {strength.items.map((i) => (
                      <li key={i.key} className={cn("flex items-center gap-2", i.done ? "text-ink-2" : "text-ink-4")}>
                        {i.done ? <Check size={13} className="text-success" aria-hidden /> : <Circle size={13} aria-hidden />}
                        {t(`strength.items.${i.key}`)}
                      </li>
                    ))}
                  </ul>
                </details>
              </div>

              <Section
                id="intro"
                title={t("intro.title")}
                meta={draft.headline || draft.summary ? <AiTag label={t("intro.ai")} /> : profile.headline ? <span className="inline-flex items-center gap-1 rounded-full border border-success/35 px-2 py-px text-[11px] font-semibold text-success"><Check size={11} aria-hidden /> {t("intro.confirmed")}</span> : null}
              >
                {(draft.headline || draft.summary) && <p className="mb-3 text-[12.5px] text-lilac">{t("intro.aiHint")}</p>}
                <form action={saveIntro} className="space-y-3">
                  <div>
                    <label className="label" htmlFor="cv-name">{t("intro.name")}</label>
                    <input id="cv-name" name="name" maxLength={120} defaultValue={user.name ?? ""} className="input" />
                  </div>
                  <div>
                    <label className="label" htmlFor="cv-headline">{t("intro.headline")}</label>
                    <input id="cv-headline" name="headline" maxLength={120} defaultValue={draft.headline ?? profile.headline ?? ""} placeholder={t("intro.headlinePh")} className={cn("input", draft.headline && "border-dashed border-lilac/60")} />
                  </div>
                  <div>
                    <label className="label" htmlFor="cv-summary">{t("intro.summary")}</label>
                    <textarea id="cv-summary" name="summary" rows={4} maxLength={3000} defaultValue={draft.summary ?? profile.summary ?? ""} placeholder={t("intro.summaryPh")} className={cn("input h-auto py-2.5", draft.summary && "border-dashed border-lilac/60")} />
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <SubmitButton className="btn-primary h-10 text-[13px]">{draft.headline || draft.summary ? t("intro.confirm") : t("intro.save")}</SubmitButton>
                  </div>
                </form>
                <div className="mt-2 flex flex-wrap gap-4 text-[12.5px]">
                  {env.aiEnabled && (
                    <form action={rewriteIntro}>
                      <SubmitButton className="font-semibold text-lilac hover:text-ink" pendingLabel={t("intro.rewriting")}>
                        {t("intro.rewrite")}
                      </SubmitButton>
                    </form>
                  )}
                  {(draft.headline || draft.summary) && (
                    <form action={dismissDraft}>
                      <input type="hidden" name="keys" value="headline,summary" />
                      <input type="hidden" name="anchor" value="#intro" />
                      <SubmitButton className="text-ink-4 hover:text-ink">{t("intro.dismiss")}</SubmitButton>
                    </form>
                  )}
                </div>
              </Section>

              <Section id="experience" title={t("experience.title")} meta={t("experience.meta", { roles: experiences.filter((e) => e.confirmed).length, cases })}>
                <RoleTimeline experiences={experiences} />
              </Section>

              <Section id="skills" title={t("skills.title")} meta={t("skills.meta")}>
                <SkillEditor skills={profile.capabilities} top={profile.topSkills} suggestions={draft.skills ?? []} />
              </Section>

              <Section id="background" title={t("background.title")} meta={bgDraft ? <AiTag label={t("intro.ai")} /> : undefined}>
                {bgDraft && <p className="mb-3 text-[12.5px] text-lilac">{t("background.ai")}</p>}
                <form action={saveBackground} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-[140px_1fr]">
                    <div>
                      <label className="label" htmlFor="cv-years">{t("background.years")}</label>
                      <input id="cv-years" name="yearsExperience" type="number" min={0} max={60} defaultValue={draft.yearsExperience ?? profile.yearsExperience ?? ""} className="input" />
                    </div>
                    <div>
                      <label className="label" htmlFor="cv-ind">{t("background.industries")}</label>
                      <input id="cv-ind" name="industries" defaultValue={(draft.industries ?? profile.industries).join(", ")} placeholder={t("background.hint")} className="input" />
                    </div>
                  </div>
                  <div>
                    <label className="label" htmlFor="cv-resp">{t("background.responsibilities")}</label>
                    <textarea id="cv-resp" name="responsibilities" rows={2} defaultValue={draft.responsibilities ?? profile.responsibilities ?? ""} className="input h-auto py-2.5" />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="label" htmlFor="cv-edu">{t("background.education")}</label>
                      <textarea id="cv-edu" name="education" rows={2} defaultValue={draft.education ?? profile.education ?? ""} className="input h-auto py-2.5" />
                    </div>
                    <div>
                      <label className="label" htmlFor="cv-lang">{t("background.languages")}</label>
                      <input id="cv-lang" name="languages" defaultValue={(draft.languages ?? profile.languages).join(", ")} placeholder={t("background.hint")} className="input" />
                    </div>
                  </div>
                  <SubmitButton className="btn-secondary h-10 text-[13px]">{t("background.save")}</SubmitButton>
                </form>
              </Section>

              <Section id="direction" title={t("direction.title")}>
                <p className="mb-3 text-[12.5px] text-ink-4">{t("direction.body")}</p>
                <form action={saveDirection} className="space-y-3">
                  <div>
                    <label className="label" htmlFor="cv-pref">{t("direction.preferredWork")}</label>
                    <textarea id="cv-pref" name="preferredWork" rows={2} defaultValue={profile.preferredWork ?? ""} className="input h-auto py-2.5" />
                  </div>
                  <div>
                    <label className="label" htmlFor="cv-amb">{t("direction.ambitions")}</label>
                    <textarea id="cv-amb" name="ambitions" rows={2} defaultValue={profile.ambitions ?? ""} className="input h-auto py-2.5" />
                  </div>
                  <SubmitButton className="btn-secondary h-10 text-[13px]">{t("direction.save")}</SubmitButton>
                </form>
              </Section>

              <div className="rounded-2xl border border-line px-[18px] py-4">
                <CvStart compact />
              </div>

              <div className="flex justify-end pt-2">
                <Link href="/onboarding?step=terms" className="btn-primary">{t("next")}</Link>
              </div>
            </div>
            <div className={cn(!preview && "hidden lg:block")}>
              <CvPreview
                profile={profile}
                experiences={experiences}
                name={user.name}
                anonymous={anonymous}
                hrefs={{ visible: href({ view: undefined }), anon: href({ view: "anon" }) }}
              />
            </div>
          </div>
        </>
      )}

      {step === "terms" && (
        <TermsEditorServer profile={profile} returnTo="/onboarding?step=approve" backHref="/onboarding?step=cv" submit="next" />
      )}

      {step === "approve" && (
        <div className="grid items-start gap-6 lg:grid-cols-[1fr_1.4fr]">
          <Card title={t("approve.checklist")}>
            <ul className="divide-y divide-line">
              {checklist.items.map((i) => (
                <li key={i.key} className="flex items-center gap-3 py-3 text-[14px] text-ink">
                  <span className={cn("grid h-[22px] w-[22px] flex-none place-items-center rounded-full", i.done ? "bg-success/15 text-success" : "border-[1.5px] border-warning/60")}>
                    {i.done && <Check size={13} strokeWidth={3} aria-hidden />}
                  </span>
                  <span className="flex-1">{t(`approve.items.${i.key}`)}</span>
                  {!i.done && (
                    <Link href={i.key === "terms" ? "/onboarding?step=terms" : `/onboarding?step=cv#${i.key === "profile" ? "intro" : i.key === "role" ? "experience" : "skills"}`} className="text-[12.5px] font-semibold text-warning hover:text-ink">
                      {t("approve.fix")}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-ink-3">{t("approve.body")}</p>
            <form action={approveProfile} className="mt-4">
              {checklist.ready ? (
                <SubmitButton>{t("approve.button")}</SubmitButton>
              ) : (
                <>
                  <button type="button" disabled aria-describedby="approve-blocked" className="btn-primary cursor-not-allowed opacity-50">
                    {t("approve.button")}
                  </button>
                  <p id="approve-blocked" className="mt-2 text-[12.5px] text-ink-4">{t("approve.blocked")}</p>
                </>
              )}
            </form>
            <p className="mt-3 text-xs text-ink-4">{t("approve.note")}</p>
          </Card>
          <div className="space-y-4">
            <Notice>{tc("aiPrinciple")}</Notice>
            <ProfileCard profile={full} name={user.name} />
          </div>
        </div>
      )}
    </div>
  );
}
