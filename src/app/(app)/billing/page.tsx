import Link from "next/link";
import { getTranslations, getLocale } from "next-intl/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { dec, formatMoney } from "@/lib/money";
import { Badge, Card, Celebrate, Empty, PageHeader, Stat } from "@/components/ui";

export default async function BillingOverview() {
  const user = await requireUser();
  const t = await getTranslations("billing");
  const locale = await getLocale();
  const financeOrgIds = user.memberships.filter((m) => m.roles.some((r) => r === "FINANCE" || r === "OWNER")).map((m) => m.organizationId);
  const [payouts, orgBases] = await Promise.all([
    db.payout.findMany({ where: { recipientUserId: user.id }, include: { invoiceBasis: { include: { assignment: true } } }, orderBy: { createdAt: "desc" } }),
    financeOrgIds.length
      ? db.invoiceBasis.findMany({
          where: { assignment: { clientOrgId: { in: financeOrgIds } }, status: { not: "CANCELLED" } },
          include: { assignment: true },
          orderBy: { createdAt: "desc" },
          take: 100,
        })
      : Promise.resolve([]),
  ]);
  const sum = (kind?: string, status?: string) =>
    payouts.filter((p) => (!kind || p.kind === kind) && (!status || p.status === status)).reduce((s, p) => s.add(p.amount), dec(0));
  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={financeOrgIds.length ? <a href="/api/billing/export.csv" className="btn-secondary">{t("exportCsv")}</a> : null}
      />
      {(() => {
        const recent = payouts.find((p) => p.status === "PAID" && p.paidAt && Date.now() - p.paidAt.getTime() < 14 * 86400000);
        return recent ? (
          <Celebrate title={t("payoutCelebrate", { amount: formatMoney(recent.amount, "DKK", locale) })}>{recent.invoiceBasis.assignment.title}</Celebrate>
        ) : null;
      })()}
      {user.accountType === "CONSULTANT" && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat label={t("deliveryIncome")} value={formatMoney(sum("CONSULTANT"), "DKK", locale)} />
            <Stat label={t("referralIncome")} value={formatMoney(sum("REFERRAL"), "DKK", locale)} hint={t("referralIncomeHint")} />
            <Stat label={t("pendingPayout")} value={formatMoney(sum(undefined, "PENDING"), "DKK", locale)} />
          </div>
          <Card title={t("myPayouts")}>
            {payouts.length === 0 ? (
              <Empty>{t("noPayouts")}</Empty>
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>{t("basis")}</th>
                    <th>{t("assignment")}</th>
                    <th>{t("kind")}</th>
                    <th className="text-right">{t("amount")}</th>
                    <th>{t("statusLabel")}</th>
                  </tr>
                </thead>
                <tbody>
                  {payouts.map((p) => (
                    <tr key={p.id}>
                      <td>{p.invoiceBasis.reference}</td>
                      <td><Link href={`/assignments/${p.invoiceBasis.assignmentId}/billing`} className="hover:underline">{p.invoiceBasis.assignment.title}</Link></td>
                      <td>{t(`payoutKind.${p.kind}`)}</td>
                      <td className="text-right">{formatMoney(p.amount, p.currency, locale)}</td>
                      <td><Badge tone={p.status === "PAID" ? "green" : "amber"}>{t(`payoutStatus.${p.status}`)}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <p className="mt-3 text-xs text-ink-4">{t("payoutNote")}</p>
          </Card>
        </>
      )}
      {financeOrgIds.length > 0 && (
        <Card title={t("orgBases")}>
          {orgBases.length === 0 ? (
            <Empty>{t("empty")}</Empty>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>{t("basis")}</th>
                  <th>{t("assignment")}</th>
                  <th className="text-right">{t("clientTotal")}</th>
                  <th>{t("statusLabel")}</th>
                </tr>
              </thead>
              <tbody>
                {orgBases.map((b) => (
                  <tr key={b.id}>
                    <td>{b.reference}</td>
                    <td><Link href={`/assignments/${b.assignmentId}/billing`} className="hover:underline">{b.assignment.title}</Link></td>
                    <td className="text-right">{formatMoney(b.clientTotal, b.currency, locale)}</td>
                    <td><Badge>{t(`status.${b.status}`)}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}
    </div>
  );
}
