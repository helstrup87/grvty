import Link from "next/link";
import { isSeller } from "@/lib/roles";
import { getTranslations, getLocale } from "next-intl/server";
import { ChevronRight, Download } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { dec, formatMoney } from "@/lib/money";
import { Card, Celebrate, Empty, PageHeader, Stat, cn } from "@/components/ui";
import { basisTone } from "@/components/basis-card";

const toneText = { neutral: "text-ink-3", amber: "text-warning", violet: "text-lilac", cyan: "text-ice", green: "text-success", pink: "text-danger" } as const;

/** Én række i en pengeliste: titel og meta til venstre, beløb og status til højre, hele rækken er et link. */
function MoneyRow({ href, title, meta, amount, status, tone }: { href: string; title: string; meta: string; amount: string; status: string; tone: keyof typeof toneText }) {
  return (
    <li className="border-t border-line first:border-t-0">
      <Link href={href} className="flex min-h-[64px] items-center gap-3 px-4 py-3 hover:bg-surface-2/60 sm:px-[22px]">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-ink">{title}</span>
          <span className="block truncate text-[12.5px] text-ink-4">{meta}</span>
        </span>
        <span className="shrink-0 text-right">
          <span className="num block font-bold text-ink">{amount}</span>
          <span className={cn("block text-[12px] font-semibold", toneText[tone])}>{status}</span>
        </span>
        <ChevronRight size={16} className="shrink-0 text-ink-4" aria-hidden />
      </Link>
    </li>
  );
}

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
  const kr = (v: unknown, cur = "DKK") => formatMoney(v as string, cur, locale).replace(/,00(?=\D*$)/, "");
  const date = (d: Date) =>
    d.toLocaleDateString(locale, { day: "numeric", month: "short", ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }) });
  const recent = payouts.find((p) => p.status === "PAID" && p.paidAt && Date.now() - p.paidAt.getTime() < 14 * 86400000);

  return (
    <div className="space-y-3 sm:space-y-5">
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          financeOrgIds.length ? (
            <a href="/api/billing/export.csv" className="btn-secondary">
              <Download size={15} /> {t("exportCsv")}
            </a>
          ) : null
        }
      />
      {recent && <Celebrate title={t("payoutCelebrate", { amount: formatMoney(recent.amount, "DKK", locale) })}>{recent.invoiceBasis.assignment.title}</Celebrate>}

      {isSeller(user) && (
        <>
          <Card>
            <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
              <div className="col-span-2 sm:order-3 sm:col-span-1">
                <Stat label={t("pendingPayout")} value={kr(sum(undefined, "PENDING"))} tone="ice" />
              </div>
              <Stat label={t("deliveryIncome")} value={kr(sum("CONSULTANT"))} />
              <Stat label={t("referralIncome")} value={kr(sum("REFERRAL"))} hint={t("referralIncomeHint")} />
            </div>
          </Card>
          <Card title={t("myPayouts")}>
            {payouts.length === 0 ? (
              <Empty compact title={t("noPayouts")}>{t("payoutNote")}</Empty>
            ) : (
              <>
                <ul className="-mx-4 -my-1 sm:-mx-[22px]">
                  {payouts.map((p) => (
                    <MoneyRow
                      key={p.id}
                      href={`/assignments/${p.invoiceBasis.assignmentId}/billing`}
                      title={p.invoiceBasis.assignment.title}
                      meta={`${p.invoiceBasis.reference} · ${t(`payoutKind.${p.kind}`)} · ${date(p.paidAt ?? p.createdAt)}`}
                      amount={kr(p.amount, p.currency)}
                      status={t(`payoutStatus.${p.status}`)}
                      tone={p.status === "PAID" ? "green" : "amber"}
                    />
                  ))}
                </ul>
                <p className="mt-3 text-xs text-ink-4">{t("payoutNote")}</p>
              </>
            )}
          </Card>
        </>
      )}

      {financeOrgIds.length > 0 && (
        <Card title={t("orgBases")}>
          {orgBases.length === 0 ? (
            <Empty compact>{t("empty")}</Empty>
          ) : (
            <ul className="-mx-4 -my-1 sm:-mx-[22px]">
              {orgBases.map((b) => (
                <MoneyRow
                  key={b.id}
                  href={`/assignments/${b.assignmentId}/billing`}
                  title={b.assignment.title}
                  meta={`${b.reference} · ${date(b.createdAt)}`}
                  amount={kr(b.clientTotal, b.currency)}
                  status={t(`statusShort.${b.status}`)}
                  tone={basisTone[b.status]}
                />
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}
