import { isMonthlyFrame } from "@/lib/ongoing";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations, getLocale } from "next-intl/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { approvedSowVersion, canManage, isTeamMember, loadAssignment } from "@/lib/assignments";
import { formatMoney } from "@/lib/money";
import { Badge, Card, Empty, Notice } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { createChangeRequest, withdrawChangeRequest } from "../../sow-actions";

const tones = { PROPOSED: "amber", APPROVED: "green", REJECTED: "pink", WITHDRAWN: "neutral" } as const;

export default async function ChangesPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const { error } = await searchParams;
  const user = await requireUser();
  const { a, access } = await loadAssignment(id, user);
  if (access !== "participant") redirect(`/assignments/${id}`);
  const t = await getTranslations("changes");
  const locale = await getLocale();
  const crs = await db.changeRequest.findMany({ where: { assignmentId: id }, include: { createdBy: true }, orderBy: { number: "desc" } });
  const ongoing = isMonthlyFrame(approvedSowVersion(a)?.pricingModel);
  const canCreate = (canManage(user, a) || isTeamMember(user, a, true)) && Boolean(approvedSowVersion(a)) && a.status === "ACTIVE";
  return (
    <div className="space-y-6">
      {error && <Notice tone="pink">{t(`errors.${["pending", "fields"].includes(error) ? error : "forbidden"}`)}</Notice>}
      <Card title={t("title")}>
        <p className="mb-4 text-sm text-ink-3">{t("intro")}</p>
        {crs.length === 0 ? (
          <Empty>{t("empty")}</Empty>
        ) : (
          <ul className="divide-y divide-line">
            {crs.map((cr) => (
              <li key={cr.id} className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm">
                <div>
                  <div className="font-semibold text-ink">
                    CR-{String(cr.number).padStart(3, "0")} · {cr.title} <Badge tone={tones[cr.status]}>{t(`status.${cr.status}`)}</Badge>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-ink-3">{cr.description}</p>
                  <p className="mt-1 text-xs text-ink-4">
                    {cr.createdBy.name ?? cr.createdBy.email} · {cr.createdAt.toLocaleDateString(locale)}
                    {cr.deltaQuantity && ` · Δ ${cr.deltaQuantity} ${t("units")}`}
                    {cr.deltaBudget && ` · Δ ${formatMoney(cr.deltaBudget, a.currency, locale)}`}
                    {cr.deltaWeeks && ` · Δ ${cr.deltaWeeks} ${t("weeks")}`}
                  </p>
                </div>
                <div className="flex gap-2">
                  {cr.status === "PROPOSED" && (
                    <>
                      <Link href={`/assignments/${id}/sow`} className="btn-secondary px-3 py-1 text-xs">{t("review")}</Link>
                      {(cr.createdById === user.id || canManage(user, a)) && (
                        <form action={withdrawChangeRequest}>
                          <input type="hidden" name="id" value={id} />
                          <input type="hidden" name="crId" value={cr.id} />
                          <SubmitButton className="btn-ghost px-3 py-1 text-xs">{t("withdraw")}</SubmitButton>
                        </form>
                      )}
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {canCreate && (
        <Card title={t("new")}>
          <form action={createChangeRequest} className="grid gap-4 sm:grid-cols-3">
            <input type="hidden" name="id" value={id} />
            <div className="sm:col-span-3">
              <span className="label">{t("fieldTitle")}</span>
              <input name="title" required className="input" />
            </div>
            <div className="sm:col-span-3">
              <span className="label">{t("description")}</span>
              <textarea name="description" required rows={3} className="input" />
            </div>
            <div>
              <span className="label">{t(ongoing ? "deltaCap" : "deltaQuantity")}</span>
              <input name="deltaQuantity" className="input" placeholder={ongoing ? "+5" : "+24"} />
            </div>
            <div>
              <span className="label">{t("deltaBudget")}</span>
              <input name="deltaBudget" className="input" placeholder="+40000" />
            </div>
            <div>
              <span className="label">{t("deltaWeeks")}</span>
              <input name="deltaWeeks" className="input" placeholder="+2" />
            </div>
            <div className="sm:col-span-3">
              <SubmitButton>{t("create")}</SubmitButton>
              <p className="mt-2 text-xs text-ink-4">{t("hint")}</p>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
