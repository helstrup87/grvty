import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { requireUser } from "@/lib/session";
import { canManage, loadAssignment } from "@/lib/assignments";
import { Card, Empty, Notice } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { ClientMatchCard } from "@/components/match-card";
import { runAssignmentMatching } from "../../match-actions";

export default async function MatchesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ran?: string; error?: string; published?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser();
  const { a, access } = await loadAssignment(id, user);
  if (access !== "participant") redirect(`/assignments/${id}`);
  const t = await getTranslations("matches");
  const tc = await getTranslations("common");
  const manage = canManage(user, a);
  const matches = await db.match.findMany({
    where: { assignmentId: id },
    include: { consultant: { include: { profile: true } } },
    orderBy: [{ score: "desc" }, { createdAt: "asc" }],
  });
  const active = matches.filter((m) => m.status !== "DECLINED");
  return (
    <div className="space-y-6">
      {sp.published && <Notice tone="cyan">{t("published")}</Notice>}
      {sp.ran && <Notice tone="cyan">{t("ran", { count: Number(sp.ran) })}</Notice>}
      {sp.error && <Notice tone="pink">{sp.error === "ai" ? t("aiError") : tc("forbidden")}</Notice>}
      <Card
        title={t("title")}
        actions={
          manage && a.status !== "DRAFT" && a.status !== "COMPLETED" && a.status !== "CANCELLED" ? (
            <form action={runAssignmentMatching}>
              <input type="hidden" name="id" value={id} />
              <SubmitButton pendingLabel={t("running")}>{t("run")}</SubmitButton>
            </form>
          ) : null
        }
      >
        <p className="mb-4 text-sm text-ink-3">{t("intro")}</p>
        {!env.aiEnabled && <div className="mb-4"><Notice tone="amber">{t("fallback")}</Notice></div>}
        {a.status === "DRAFT" && <Notice>{t("publishFirst")}</Notice>}
        {active.length === 0 ? (
          <Empty>{t("empty")}</Empty>
        ) : (
          <div className="grid gap-3">
            {active.map((m) => (
              <ClientMatchCard
                key={m.id}
                match={m}
                confidential={a.visibility === "CONFIDENTIAL"}
                canAct={manage}
                teamLink={`/assignments/${id}/team`}
              />
            ))}
          </div>
        )}
        <p className="mt-4 text-xs text-ink-4">{t("noCommitment")}</p>
      </Card>
    </div>
  );
}
