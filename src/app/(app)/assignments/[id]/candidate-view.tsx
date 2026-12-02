import { getTranslations, getLocale } from "next-intl/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { loadAssignment } from "@/lib/assignments";
import { formatMoney } from "@/lib/money";
import { Badge, Card, Notice } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { consultantRespond } from "../match-actions";

/** Limited view for consultants who are matched with, or browsing, an assignment. */
export async function CandidateView({ assignmentId }: { assignmentId: string }) {
  const user = await requireUser();
  const { a } = await loadAssignment(assignmentId, user);
  const t = await getTranslations("assignments");
  const tm = await getTranslations("matches");
  const locale = await getLocale();
  const match = await db.match.findUnique({ where: { assignmentId_consultantUserId: { assignmentId, consultantUserId: user.id } } });
  const confidential = a.visibility === "CONFIDENTIAL" && !match?.identityRevealedAt;
  return (
    <div className="space-y-6">
      {confidential && <Notice tone="pink">{tm("confidentialNotice")}</Notice>}
      {match?.rationale && (
        <Card title={tm("whyYou")}>
          <p className="text-sm">{match.rationale}</p>
          {match.score != null && <p className="mt-2 text-xs text-ink-4">{tm("score")}: {match.score}/100</p>}
        </Card>
      )}
      <Card title={t("scope")}>
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          {!confidential && a.description && (
            <div className="sm:col-span-2">
              <dt className="label">{t("fields.description")}</dt>
              <dd className="whitespace-pre-wrap">{a.description}</dd>
            </div>
          )}
          <div>
            <dt className="label">{t("fields.expectedOutcome")}</dt>
            <dd className="whitespace-pre-wrap">{a.expectedOutcome ?? "–"}</dd>
          </div>
          <div>
            <dt className="label">{t("fields.deliverables")}</dt>
            <dd><ul className="list-disc pl-5">{a.deliverables.map((d) => <li key={d}>{d}</li>)}</ul></dd>
          </div>
          <div>
            <dt className="label">{t("fields.capabilities")}</dt>
            <dd className="flex flex-wrap gap-1.5">{a.capabilities.map((c) => <Badge key={c} tone="violet">{c}</Badge>)}</dd>
          </div>
          <div>
            <dt className="label">{t("estimate")}</dt>
            <dd>
              {a.durationWeeks ? `${a.durationWeeks} ${t("weeks")}` : "–"} · {a.location ?? "–"} · {a.startDate?.toLocaleDateString(locale) ?? "–"}
            </dd>
          </div>
          <div>
            <dt className="label">{t("budget")}</dt>
            <dd>{a.budgetMax ? `${formatMoney(a.budgetMin ?? 0, a.currency, locale)} – ${formatMoney(a.budgetMax, a.currency, locale)}` : "–"}</dd>
          </div>
          <div>
            <dt className="label">{t("fields.compensationType")}</dt>
            <dd>{t(`compensation.${a.compensationType}`)}{a.cashSharePct ? ` (${a.cashSharePct} % ${t("cash")})` : ""}</dd>
          </div>
        </dl>
      </Card>
      <Card>
        {match && (match.status === "CONSULTANT_INTERESTED" || match.status === "MUTUAL") ? (
          <p className="text-sm text-emerald-300">
            ✓ {match.status === "MUTUAL" ? tm("mutual") : tm("youAreInterested")}
          </p>
        ) : match?.status === "DECLINED" ? (
          <p className="text-sm text-ink-3">{tm("declined")}</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            <form action={consultantRespond}>
              <input type="hidden" name="assignmentId" value={assignmentId} />
              <input type="hidden" name="response" value="INTERESTED" />
              <SubmitButton>{tm("interested")}</SubmitButton>
            </form>
            {match && (
              <form action={consultantRespond}>
                <input type="hidden" name="assignmentId" value={assignmentId} />
                <input type="hidden" name="response" value="DECLINE" />
                <SubmitButton className="btn-ghost">{tm("notInterested")}</SubmitButton>
              </form>
            )}
          </div>
        )}
        <p className="mt-3 text-xs text-ink-4">{tm("noCommitment")}</p>
      </Card>
    </div>
  );
}
