import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { byScore, matchConsultantInclude } from "@/lib/matching";
import { requireUser } from "@/lib/session";
import { Badge, Card, Empty, Notice, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { ClientMatchCard } from "@/components/match-card";
import { runSearchNow, setSearchStatus } from "../actions";

export default async function SearchPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ran?: string; error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser();
  const t = await getTranslations("searches");
  const tm = await getTranslations("matches");
  const search = await db.confidentialSearch.findFirst({
    where: { id, ownerId: user.id },
    include: { matches: { where: { status: { not: "DECLINED" } }, include: matchConsultantInclude() } },
  });
  if (!search) notFound();
  return (
    <div className="space-y-6">
      <PageHeader
        title={search.title}
        actions={
          <div className="flex gap-2">
            <Badge tone={search.status === "ACTIVE" ? "green" : "neutral"}>{t(`status.${search.status}`)}</Badge>
            {search.status === "ACTIVE" && (
              <form action={runSearchNow}>
                <input type="hidden" name="id" value={id} />
                <SubmitButton pendingLabel={tm("running")}>{t("runNow")}</SubmitButton>
              </form>
            )}
            <form action={setSearchStatus}>
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="status" value={search.status === "ACTIVE" ? "PAUSED" : "ACTIVE"} />
              <SubmitButton className="btn-ghost">{search.status === "ACTIVE" ? t("pause") : t("resume")}</SubmitButton>
            </form>
          </div>
        }
      />
      {sp.ran && <Notice tone="cyan">{tm("ran", { count: Number(sp.ran) })}</Notice>}
      {sp.error && <Notice tone="pink">{tm("aiError")}</Notice>}
      <div className="grid gap-4 md:grid-cols-2">
        <Card title={t("criteria")}>
          <p className="whitespace-pre-wrap text-sm">{search.criteria}</p>
        </Card>
        <Card title={t("publicSummary")}>
          <p className="whitespace-pre-wrap text-sm">{search.publicSummary}</p>
          <p className="mt-2 text-xs text-ink-4">{t("publicSummaryHint")}</p>
        </Card>
      </div>
      <Card title={t("anonymousMatches")}>
        {search.matches.length === 0 ? (
          <Empty>{t("noMatches")}</Empty>
        ) : (
          <div className="grid gap-3">
            {[...search.matches].sort(byScore).map((m) => <ClientMatchCard key={m.id} match={m} need={{ capabilities: search.capabilities }} confidential canAct />)}
          </div>
        )}
        <p className="mt-4 text-xs text-ink-4">{t("disclaimer")}</p>
      </Card>
    </div>
  );
}
