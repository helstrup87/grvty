import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { requireUser } from "@/lib/session";
import { ensureProfile } from "@/lib/profile";
import type { ChatTurn } from "@/lib/ai";
import { Card, Notice, PageHeader, cn } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { AiChat } from "@/components/ai-chat";
import { ProfileDetailsForm } from "@/components/profile/profile-forms";
import { TermsEditorServer } from "@/components/profile/terms-editor-server";
import { Check } from "lucide-react";
import { ProfileCard } from "@/components/profile/profile-card";
import { approveProfile, interviewFinish, interviewReset, interviewSend, uploadCv } from "./actions";

const STEPS = ["cv", "profile", "interview", "terms", "approve"] as const;
type Step = (typeof STEPS)[number];

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ step?: string; error?: string }> }) {
  const user = await requireUser({ allowPending: true });
  if (user.accountType !== "CONSULTANT") redirect("/dashboard");
  if (user.applicationMessage === null) redirect("/welcome");
  const { step: rawStep, error } = await searchParams;
  const step: Step = (STEPS as readonly string[]).includes(rawStep ?? "") ? (rawStep as Step) : "cv";
  const t = await getTranslations("onboarding");
  const tc = await getTranslations("common");
  const profile = await ensureProfile(user.id);
  const full = await db.consultantProfile.findUniqueOrThrow({ where: { id: profile.id }, include: { certifications: true } });
  const convo = await db.aiConversation.findFirst({ where: { userId: user.id, kind: "PROFILE_INTERVIEW" }, orderBy: { createdAt: "desc" } });
  const doneSteps: Record<Step, boolean> = {
    cv: Boolean(profile.cvFileId),
    profile: Boolean(profile.headline && profile.capabilities.length),
    interview: convo?.status === "COMPLETED",
    terms: Boolean(profile.dayRate),
    approve: profile.status === "APPROVED",
  };
  const errorText: Record<string, string> = {
    "ai-disabled": tc("aiDisabled"),
    "ai-refused": t("errors.aiRefused"),
    "ai-failed": t("errors.aiFailed"),
    file: t("errors.file"),
    short: t("errors.short"),
    incomplete: t("errors.incomplete"),
  };

  return (
    <div className={cn("mx-auto", step === "terms" ? "max-w-none" : "max-w-4xl")}>
      <div className="mb-7 flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <PageHeader compact title={t(`heads.${step}.title`)} keyword={t(`heads.${step}.keyword`)} subtitle={t(`heads.${step}.subtitle`)} />
        <ol className="flex flex-wrap items-center gap-2" aria-label={t("stepsLabel")}>
          {STEPS.map((s, i) => {
            const done = doneSteps[s];
            const cur = s === step;
            return (
              <li key={s} className="flex items-center gap-2">
                {i > 0 && <span className="h-px w-5 bg-line-2" aria-hidden />}
                <Link href={`/onboarding?step=${s}`} aria-current={cur ? "step" : undefined} className={cn("flex items-center gap-2 text-[12.5px]", cur ? "text-ink" : "text-ink-4 hover:text-ink")}>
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
      {error && (
        <div className="mb-6">
          <Notice tone="pink">{errorText[error] ?? tc("error")}</Notice>
        </div>
      )}
      {!env.aiEnabled && (step === "cv" || step === "interview") && (
        <div className="mb-6">
          <Notice tone="amber">{tc("aiDisabled")}</Notice>
        </div>
      )}

      {step === "cv" && (
        <Card title={t("cv.title")}>
          <p className="mb-4 text-sm text-ink-3">{t("cv.body")}</p>
          <form action={uploadCv} className="space-y-4">
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line-2 p-10 text-center hover:border-violet">
              <span className="font-semibold text-ink">{t("cv.drop")}</span>
              <span className="text-xs text-ink-4">PDF · DOCX · max 10 MB</span>
              <input type="file" name="cv" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" required className="text-xs" />
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <SubmitButton pendingLabel={t("cv.analysing")}>{t("cv.upload")}</SubmitButton>
              <Link href="/onboarding?step=profile" className="btn-ghost">{t("cv.skip")}</Link>
            </div>
            <p className="text-xs text-ink-4">{t("cv.privacy")}</p>
          </form>
        </Card>
      )}

      {step === "profile" && (
        <Card title={t("profileStep.title")}>
          <p className="mb-5 text-sm text-ink-3">{t("profileStep.body")}</p>
          <ProfileDetailsForm profile={profile} name={user.name ?? ""} returnTo="/onboarding?step=interview" />
        </Card>
      )}

      {step === "interview" && (
        <Card title={t("interview.title")}>
          <p className="mb-4 text-sm text-ink-3">{t("interview.body")}</p>
          <AiChat
            initial={((convo?.status === "ACTIVE" ? convo.messages : []) as ChatTurn[]) ?? []}
            send={interviewSend}
            autoStart={env.aiEnabled}
            labels={{
              placeholder: t("interview.placeholder"),
              send: tc("send"),
              you: t("interview.you"),
              ai: "Grvty AI",
              thinking: t("interview.thinking"),
              start: t("interview.start"),
              errors: errorText,
            }}
          />
          <div className="mt-4 flex flex-wrap gap-3">
            <form action={interviewFinish}>
              <SubmitButton pendingLabel={t("interview.creating")}>{t("interview.finish")}</SubmitButton>
            </form>
            <form action={interviewReset}>
              <SubmitButton className="btn-ghost">{t("interview.reset")}</SubmitButton>
            </form>
            <Link href="/onboarding?step=terms" className="btn-ghost">{t("interview.skip")}</Link>
          </div>
        </Card>
      )}

      {step === "terms" && (
        <TermsEditorServer profile={profile} returnTo="/onboarding?step=approve" backHref="/onboarding?step=interview" submit="next" />
      )}

      {step === "approve" && (
        <div className="space-y-6">
          <Notice>{tc("aiPrinciple")}</Notice>
          <ProfileCard profile={full} name={user.name} />
          <Card>
            <p className="text-sm text-ink-3">{t("approve.body")}</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <form action={approveProfile}>
                <SubmitButton>{t("approve.button")}</SubmitButton>
              </form>
              <Link href="/onboarding?step=profile" className="btn-secondary">{tc("edit")}</Link>
            </div>
            <p className="mt-3 text-xs text-ink-4">{t("approve.note")}</p>
          </Card>
        </div>
      )}
    </div>
  );
}
