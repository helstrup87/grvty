import Link from "next/link";
import { getTranslations, getLocale } from "next-intl/server";
import type { Match, User, ConsultantProfile } from "@prisma/client";
import { Badge } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { ScoreRing } from "@/components/ds/score-ring";
import { formatMoney } from "@/lib/money";
import { requiresStagedDisclosure } from "@/lib/matching";
import { acceptNda, clientRespond } from "@/app/(app)/assignments/match-actions";

const tones = { SUGGESTED: "neutral", CONSULTANT_INTERESTED: "cyan", CLIENT_INTERESTED: "violet", MUTUAL: "green", DECLINED: "pink" } as const;

/** A match as seen by the client / search owner. */
export async function ClientMatchCard({
  match,
  confidential,
  canAct,
  teamLink,
}: {
  match: Match & { consultant: User & { profile: ConsultantProfile | null } };
  confidential: boolean;
  canAct: boolean;
  teamLink?: string;
}) {
  const t = await getTranslations("matches");
  const tp = await getTranslations("profile");
  const locale = await getLocale();
  const p = match.consultant.profile;
  const staged = requiresStagedDisclosure({ confidential, profileVisibility: p?.visibility });
  const revealed = !staged || Boolean(match.identityRevealedAt);
  const name = revealed ? (match.consultant.name ?? match.consultant.email) : `${tp("anonymousProfile")} · ${p?.anonymousAlias}`;
  return (
    <div className="rounded-xl border border-line p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="font-semibold text-ink">
            {revealed ? <Link href={`/consultants/${match.consultantUserId}`} className="hover:underline">{name}</Link> : name}
          </div>
          <div className="text-xs text-ink-3">{p?.headline}</div>
        </div>
        <div className="flex items-center gap-2">
          {match.score != null && <ScoreRing score={match.score} size={38} />}
          <Badge tone={tones[match.status]}>{t(`status.${match.status}`)}</Badge>
          <Badge>{t(`source.${match.source}`)}</Badge>
        </div>
      </div>
      {match.rationale && <p className="mt-2 text-sm text-ink-2">{match.rationale}</p>}
      <div className="mt-2 flex flex-wrap gap-1.5">
        {p?.capabilities.slice(0, 8).map((c) => <Badge key={c} tone="violet">{c}</Badge>)}
      </div>
      <div className="mt-2 text-xs text-ink-4">
        {p?.yearsExperience != null && `${p.yearsExperience} ${tp("years")} · `}
        {p?.dayRate && `${formatMoney(p.dayRate, p.currency, locale)}/${tp("day")} · `}
        {p?.availableFrom && `${tp("availableFrom")} ${p.availableFrom.toLocaleDateString(locale)}`}
      </div>
      {canAct && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {(match.status === "SUGGESTED" || match.status === "CONSULTANT_INTERESTED") && (
            <>
              <form action={clientRespond}>
                <input type="hidden" name="matchId" value={match.id} />
                <input type="hidden" name="response" value="INTERESTED" />
                <SubmitButton className="btn-primary px-4 py-1.5 text-xs">{t("expressInterest")}</SubmitButton>
              </form>
              <form action={clientRespond}>
                <input type="hidden" name="matchId" value={match.id} />
                <input type="hidden" name="response" value="DECLINE" />
                <SubmitButton className="btn-ghost px-4 py-1.5 text-xs">{t("decline")}</SubmitButton>
              </form>
            </>
          )}
          {match.status === "MUTUAL" && staged && !match.identityRevealedAt && (
            match.ndaClientAcceptedAt ? (
              <span className="text-xs text-ink-3">{t("waitingNdaOther")}</span>
            ) : (
              <form action={acceptNda}>
                <input type="hidden" name="matchId" value={match.id} />
                <SubmitButton className="btn-primary px-4 py-1.5 text-xs" confirm={t("ndaConfirm")}>{t("acceptNda")}</SubmitButton>
              </form>
            )
          )}
          {match.status === "MUTUAL" && revealed && teamLink && (
            <Link href={`${teamLink}?add=${match.consultantUserId}`} className="btn-secondary px-4 py-1.5 text-xs">{t("proposeForTeam")}</Link>
          )}
          {match.status === "MUTUAL" && revealed && <Link href="/messages" className="btn-ghost px-4 py-1.5 text-xs">{t("message")}</Link>}
        </div>
      )}
    </div>
  );
}
