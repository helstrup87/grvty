import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { requireUser, hasOrgRole } from "@/lib/session";
import { canApproveForClient, canManage, canViewFinance, isTeamMember, loadAssignment } from "@/lib/assignments";
import { Card, Empty, Notice } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { BasisCard, basisInclude } from "@/components/basis-card";
import { generateBasis } from "../../../billing/actions";

export default async function AssignmentBillingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; created?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser();
  const { a, access } = await loadAssignment(id, user);
  if (access !== "participant" || !canViewFinance(user, a)) redirect(`/assignments/${id}`);
  const t = await getTranslations("billing");
  const bases = await db.invoiceBasis.findMany({ where: { assignmentId: id }, include: basisInclude, orderBy: { createdAt: "desc" } });
  const canGenerate = user.isAdmin || canManage(user, a) || canApproveForClient(user, a) || Boolean(a.clientOrgId && hasOrgRole(user, a.clientOrgId, "FINANCE"));
  const showInternal = user.isAdmin || isTeamMember(user, a) || a.originatorId === user.id;
  const now = new Date();
  const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const unbilled = await db.timeEntry.count({ where: { assignmentId: id, status: "APPROVED", invoiceBasisId: null } });
  return (
    <div className="space-y-3 sm:space-y-5">
      {sp.created && <Notice tone="cyan">{t("created")}</Notice>}
      {sp.error && <Notice tone="pink">{t(`errors.${sp.error === "empty" ? "empty" : "forbidden"}`)}</Notice>}
      <Notice tone="amber">{t("pilotNote")}</Notice>
      {canGenerate && (
        <Card title={t("generate")}>
          <form action={generateBasis} className="grid gap-2 sm:flex sm:flex-wrap sm:items-end sm:gap-3">
            <input type="hidden" name="assignmentId" value={id} />
            <div>
              <span className="label">{t("month")}</span>
              <input type="month" name="month" defaultValue={defaultMonth} className="input h-11 sm:h-[38px]" />
            </div>
            <SubmitButton className="btn-primary h-11 w-full sm:h-9 sm:w-auto">{t("generateButton")}</SubmitButton>
          </form>
          <p className="mt-2 text-xs text-ink-4">{t("generateHint", { count: unbilled })}</p>
        </Card>
      )}
      <Card title={t("bases")}>
        {bases.length === 0 ? (
          <Empty>{t("empty")}</Empty>
        ) : (
          <div className="space-y-4">
            {bases.map((b) => (
              <BasisCard key={b.id} b={b} canApprove={canApproveForClient(user, a)} showInternal={showInternal} />
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
