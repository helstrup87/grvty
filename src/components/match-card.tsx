import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { CalendarException, ConsultantProfile, Match, ProfileExperience, User } from "@prisma/client";
import { ChevronDown, Lock, Sparkles } from "lucide-react";
import { cn } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { ScoreRing } from "@/components/ds/score-ring";
import { requiresStagedDisclosure } from "@/lib/matching";
import { CLIENT_DECLINE_REASONS, matchFit, type MatchNeed } from "@/lib/match-fit";
import { acceptNda, clientRespond } from "@/app/(app)/assignments/match-actions";
import { FitGrid, WeekFit } from "@/components/match/fit";

export type MatchWithConsultant = Match & {
  consultant: User & { profile: (ConsultantProfile & { experiences?: ProfileExperience[]; calendarExceptions?: CalendarException[] }) | null };
};

/** Bedste resultat: fra en case, ellers fra den nyeste rolle med et resultat. */
function bestResult(exps: ProfileExperience[]) {
  const withResult = exps.filter((e) => e.confirmed && e.results.length > 0);
  const pick = withResult.find((e) => e.isCase) ?? withResult.sort((a, b) => (b.startDate?.getTime() ?? 0) - (a.startDate?.getTime() ?? 0))[0];
  return pick ? { text: pick.results[0], org: pick.organisation, isCase: pick.isCase } : null;
}

/** Reason-chips som radioknapper. Bruges både af køber og sælger. */
export function ReasonChips({ name, reasons, label }: { name: string; reasons: { value: string; label: string }[]; label: string }) {
  return (
    <fieldset className="mt-2 flex flex-wrap gap-1.5">
      <legend className="sr-only">{label}</legend>
      {reasons.map((r, i) => (
        <label
          key={r.value}
          className="inline-flex h-[30px] cursor-pointer items-center rounded-full border border-line-2 px-3 text-[12.5px] text-ink has-[:checked]:border-violet has-[:checked]:bg-violet/20 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-cyan"
        >
          <input type="radio" name={name} value={r.value} defaultChecked={i === 0} className="sr-only" />
          {r.label}
        </label>
      ))}
    </fieldset>
  );
}

/** Et match, som køberen (eller søgningens ejer) ser det. */
export async function ClientMatchCard({
  match,
  need,
  currency = "DKK",
  confidential,
  canAct,
  teamLink,
}: {
  match: MatchWithConsultant;
  need: MatchNeed;
  currency?: string;
  confidential: boolean;
  canAct: boolean;
  teamLink?: string;
}) {
  const t = await getTranslations("matches");
  const tp = await getTranslations("profile");
  const p = match.consultant.profile;
  const staged = requiresStagedDisclosure({ confidential, profileVisibility: p?.visibility });
  const revealed = !staged || Boolean(match.identityRevealedAt);
  const name = revealed ? (match.consultant.name ?? match.consultant.email) : `${tp("anonymousProfile")} · ${p?.anonymousAlias}`;
  const initials = (match.consultant.name ?? "?").split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const fit = p ? matchFit(need, p, p.calendarExceptions ?? []) : null;
  const best = p ? bestResult(p.experiences ?? []) : null;
  const hot = match.status === "CONSULTANT_INTERESTED";
  const canAnswer = match.status === "SUGGESTED" || match.status === "CONSULTANT_INTERESTED";

  return (
    <article className={cn("rounded-2xl border bg-surface px-[18px] py-4", hot ? "border-cyan/45" : "border-line-2")}>
      <div className="grid grid-cols-[44px_1fr_auto] items-center gap-3">
        <span className={cn("grid h-11 w-11 place-items-center rounded-full text-sm font-bold", revealed ? "bg-gradient-to-br from-violet-tile to-deep text-white" : "bg-surface-3 text-lilac")}>
          {revealed ? initials : <Lock size={16} aria-hidden />}
        </span>
        <div className="min-w-0">
          <div className="truncate text-[15px] font-semibold text-ink">
            {revealed ? <Link href={`/consultants/${match.consultantUserId}`} className="hover:underline">{name}</Link> : name}
          </div>
          <div className="text-[12.5px] text-ink-3">
            {[p?.headline, p?.yearsExperience != null && `${p.yearsExperience} ${tp("years")}`].filter(Boolean).join(" · ")}
          </div>
        </div>
        {match.score != null ? (
          <ScoreRing score={match.score} size={42} />
        ) : (
          <span className="grid h-[42px] w-[42px] place-items-center rounded-full border border-dashed border-line-2 text-[10.5px] text-ink-4" title={t("noScore")}>
            {t("noScoreShort")}
          </span>
        )}
      </div>

      {fit && <FitGrid fit={fit} currency={p?.currency ?? currency} />}
      {fit && <WeekFit fit={fit} />}
      {best && (
        <p className="mt-3 text-[13px] text-ink-2">
          <b className="text-ink">{t("bestResult")}:</b> {best.text}
          {best.org && revealed && ` · ${best.org}`}
          {best.isCase && <span className="ml-1.5 rounded-full bg-cyan px-[7px] py-px align-[1px] text-[10.5px] font-bold text-space">{tp("experienceCase")}</span>}
        </p>
      )}

      <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-line pt-3">
        <span className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-3">
          <i className="h-2 w-2 rounded-full bg-cyan shadow-[0_0_0_3px_rgba(79,227,255,0.2)]" aria-hidden />
          {t(`clientStatus.${match.status}`)}
          {match.source === "SELF" && ` · ${t("selfNotScored")}`}
        </span>
        {canAct && canAnswer && (
          <form action={clientRespond}>
            <input type="hidden" name="matchId" value={match.id} />
            <input type="hidden" name="response" value="INTERESTED" />
            <SubmitButton className={cn(hot ? "btn-primary" : "btn-secondary", "h-9")}>{hot ? t("sayYesMutual") : t("expressInterest")}</SubmitButton>
          </form>
        )}
        {canAct && match.status === "MUTUAL" && staged && !match.identityRevealedAt && (
          match.ndaClientAcceptedAt ? (
            <span className="text-xs text-ink-3">{t("waitingNdaOther")}</span>
          ) : (
            <form action={acceptNda}>
              <input type="hidden" name="matchId" value={match.id} />
              <SubmitButton className="btn-primary h-9" confirm={t("ndaConfirm")}>{t("acceptNda")}</SubmitButton>
            </form>
          )
        )}
        {canAct && match.status === "MUTUAL" && revealed && teamLink && (
          <Link href={`${teamLink}?add=${match.consultantUserId}`} className="btn-secondary h-9">{t("proposeForTeam")}</Link>
        )}
        {match.status === "MUTUAL" && revealed && <Link href="/messages" className="btn-ghost h-9">{t("message")}</Link>}
        {match.rationale && (
          <details className="group order-last ml-auto [&[open]]:ml-0 [&[open]]:w-full">
            <summary className="ml-auto flex h-9 w-fit cursor-pointer list-none items-center gap-1 text-[12.5px] font-semibold text-lilac hover:text-ink [&::-webkit-details-marker]:hidden">
              {t("why")} <ChevronDown size={14} className="transition group-open:rotate-180" aria-hidden />
            </summary>
            <div className="mt-2 rounded-xl border border-violet/30 bg-violet/[0.08] px-3 py-2.5 text-[13px] text-ink-2">
              <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-lilac"><Sparkles size={12} aria-hidden /> {t("aiAssessment")}</div>
              {match.rationale}
            </div>
          </details>
        )}
        {canAct && canAnswer && (
          <details className="group [&[open]]:w-full">
            <summary className="btn-ghost h-9 cursor-pointer list-none [&::-webkit-details-marker]:hidden group-open:hidden">{t("decline")}</summary>
            <form action={clientRespond} className="rounded-xl border border-line-2 bg-surface-2 p-3 text-[12.5px] text-ink-2">
              <input type="hidden" name="matchId" value={match.id} />
              <input type="hidden" name="response" value="DECLINE" />
              {t("declineWhyClient")}
              <ReasonChips name="reason" label={t("declineWhyClient")} reasons={CLIENT_DECLINE_REASONS.map((r) => ({ value: r, label: t(`clientReasons.${r}`) }))} />
              <div className="mt-2.5">
                <SubmitButton className="btn-secondary h-9">{t("declineConfirm", { name: revealed ? (match.consultant.name ?? name).split(" ")[0] : p?.anonymousAlias ?? "" })}</SubmitButton>
              </div>
            </form>
          </details>
        )}
      </div>
      {staged && !match.identityRevealedAt && match.status !== "MUTUAL" && (
        <p className="mt-2 flex items-center gap-1.5 text-[12px] text-ink-4"><Lock size={12} aria-hidden /> {t("anonNext")}</p>
      )}
    </article>
  );
}
