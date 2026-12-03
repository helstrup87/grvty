import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { requiresStagedDisclosure } from "@/lib/matching";
import { Badge, Card, Empty, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { ScoreRing } from "@/components/ds/score-ring";
import { acceptNda, consultantRespond } from "../assignments/match-actions";

const tones = { SUGGESTED: "neutral", CONSULTANT_INTERESTED: "cyan", CLIENT_INTERESTED: "violet", MUTUAL: "green", DECLINED: "pink" } as const;

export default async function MyMatchesPage() {
  const user = await requireUser();
  const t = await getTranslations("matches");
  const matches = await db.match.findMany({
    where: { consultantUserId: user.id, status: { not: "DECLINED" } },
    include: { assignment: { include: { clientOrg: true } }, search: { include: { owner: true, organization: true } }, consultant: { include: { profile: true } } },
    orderBy: { updatedAt: "desc" },
  });
  return (
    <div>
      <PageHeader title={t("myTitle")} subtitle={t("mySubtitle")} />
      {matches.length === 0 ? (
        <Empty>{t("myEmpty")}</Empty>
      ) : (
        <div className="grid gap-4">
          {matches.map((m) => {
            const confidential = Boolean(m.search) || m.assignment?.visibility === "CONFIDENTIAL";
            const staged = requiresStagedDisclosure({ confidential, profileVisibility: m.consultant.profile?.visibility });
            const revealed = !staged || Boolean(m.identityRevealedAt);
            const title = m.assignment ? m.assignment.title : revealed ? m.search!.title : t("confidentialSearch");
            const who = m.assignment
              ? revealed || !confidential ? (m.assignment.clientOrg?.name ?? m.assignment.clientContactName ?? "") : ""
              : revealed ? (m.search!.organization?.name ?? m.search!.owner.name ?? "") : "";
            return (
              <Card key={m.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-lg font-semibold text-ink">
                      {m.assignment ? <Link href={`/assignments/${m.assignmentId}`} className="hover:underline">{title}</Link> : title}
                    </div>
                    <div className="text-xs text-ink-4">{who} {confidential && <Badge tone="pink">{t("confidentialSearch")}</Badge>}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    {m.score != null && <ScoreRing score={m.score} size={38} />}
                    <Badge tone={tones[m.status]}>{t(`status.${m.status}`)}</Badge>
                  </div>
                </div>
                {m.search && <p className="mt-2 text-sm text-ink-2">{m.search.publicSummary}</p>}
                {m.rationale && <p className="mt-2 text-sm text-ink-3">{t("whyYou")}: {m.rationale}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  {(m.status === "SUGGESTED" || m.status === "CLIENT_INTERESTED") && (
                    <>
                      <form action={consultantRespond}>
                        {m.assignmentId ? <input type="hidden" name="assignmentId" value={m.assignmentId} /> : <input type="hidden" name="matchId" value={m.id} />}
                        <input type="hidden" name="response" value="INTERESTED" />
                        <SubmitButton className="btn-primary px-4 py-1.5 text-xs">{t("interested")}</SubmitButton>
                      </form>
                      <form action={consultantRespond}>
                        {m.assignmentId ? <input type="hidden" name="assignmentId" value={m.assignmentId} /> : <input type="hidden" name="matchId" value={m.id} />}
                        <input type="hidden" name="response" value="DECLINE" />
                        <SubmitButton className="btn-ghost px-4 py-1.5 text-xs">{t("notInterested")}</SubmitButton>
                      </form>
                    </>
                  )}
                  {m.status === "MUTUAL" && staged && !m.identityRevealedAt && (
                    m.ndaConsultantAcceptedAt ? (
                      <span className="text-xs text-ink-3">{t("waitingNdaOther")}</span>
                    ) : (
                      <form action={acceptNda}>
                        <input type="hidden" name="matchId" value={m.id} />
                        <SubmitButton className="btn-primary px-4 py-1.5 text-xs" confirm={t("ndaConfirm")}>{t("acceptNda")}</SubmitButton>
                      </form>
                    )
                  )}
                  {m.status === "MUTUAL" && revealed && <Link href="/messages" className="btn-secondary px-4 py-1.5 text-xs">{t("message")}</Link>}
                </div>
              </Card>
            );
          })}
        </div>
      )}
      <p className="mt-6 text-xs text-ink-4">{t("noCommitment")}</p>
    </div>
  );
}
