import Link from "next/link";
import { getTranslations, getLocale } from "next-intl/server";
import { db } from "@/lib/db";
import { dec, formatMoney } from "@/lib/money";
import { Badge, Card, Empty, Notice, Stat } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { markInvoiced, markPaid, markPayoutPaid } from "../../billing/actions";

export default async function AdminBilling({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const t = await getTranslations("adminBilling");
  const tb = await getTranslations("billing");
  const locale = await getLocale();
  const { error } = await searchParams;
  const bases = await db.invoiceBasis.findMany({
    where: { status: { in: ["APPROVED", "INVOICED", "PAID"] } },
    include: { assignment: { include: { clientOrg: true } }, payouts: { include: { recipient: true, recipientOrg: true } }, invoice: true },
    orderBy: { approvedAt: "asc" },
  });
  const all = await db.invoiceBasis.findMany({ where: { status: { in: ["APPROVED", "INVOICED", "PAID", "SETTLED"] } } });
  const total = (k: "clientTotal" | "feeAmount" | "referralAmount") => all.reduce((s, b) => s.add(b[k]), dec(0));
  const m = (v: unknown, c = "DKK") => formatMoney(v as string, c, locale);
  return (
    <div className="space-y-6">
      {error && <Notice tone="pink">{t("stateError")}</Notice>}
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label={t("volume")} value={m(total("clientTotal"))} hint={t("volumeHint")} />
        <Stat label={t("feeRevenue")} value={m(total("feeAmount"))} hint={t("feeHint")} />
        <Stat label={t("referrals")} value={m(total("referralAmount"))} hint={t("referralHint")} />
      </div>
      <Card title={t("title")} actions={<a href="/api/billing/export.csv" className="btn-secondary">{tb("exportCsv")}</a>}>
        <p className="mb-4 text-sm text-ink-3">{t("intro")}</p>
        {bases.length === 0 ? (
          <Empty>{t("empty")}</Empty>
        ) : (
          <div className="space-y-4">
            {bases.map((b) => (
              <div key={b.id} className="rounded-xl border border-line p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-ink">{b.reference}</span> ·{" "}
                    <Link href={`/assignments/${b.assignmentId}/billing`} className="hover:underline">{b.assignment.title}</Link> · {b.assignment.clientOrg?.name}
                    {b.assignment.clientOrg?.cvr && <span className="text-ink-4"> (CVR {b.assignment.clientOrg.cvr})</span>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{m(b.clientTotal, b.currency)}</span>
                    <Badge>{tb(`status.${b.status}`)}</Badge>
                    <a href={`/api/billing/${b.id}/pdf`} target="_blank" className="text-xs text-lilac underline">PDF</a>
                  </div>
                </div>
                {b.status === "APPROVED" && (
                  <form action={markInvoiced} className="mt-3 flex flex-wrap items-end gap-2">
                    <input type="hidden" name="basisId" value={b.id} />
                    <div><span className="label">{t("invoiceNo")}</span><input name="externalRef" className="input py-2" /></div>
                    <div><span className="label">{t("dueAt")}</span><input type="date" name="dueAt" className="input py-2" /></div>
                    <SubmitButton className="btn-secondary">{t("markInvoiced")}</SubmitButton>
                  </form>
                )}
                {b.status === "INVOICED" && (
                  <form action={markPaid} className="mt-3 flex flex-wrap items-end gap-2">
                    <input type="hidden" name="basisId" value={b.id} />
                    <div><span className="label">{t("amountReceived")}</span><input name="amount" defaultValue={b.clientTotal.toFixed(2)} className="input py-2" /></div>
                    <div><span className="label">{t("receivedAt")}</span><input type="date" name="receivedAt" className="input py-2" /></div>
                    <SubmitButton className="btn-secondary">{t("markPaid")}</SubmitButton>
                    <span className="text-xs text-ink-4">{t("invoice")}: {b.invoice?.externalRef ?? "–"}</span>
                  </form>
                )}
                {b.payouts.length > 0 && (
                  <ul className="mt-3 space-y-1 border-t border-line pt-3">
                    {b.payouts.map((p) => (
                      <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span>
                          {tb(`payoutKind.${p.kind}`)}: {p.recipient.name ?? p.recipient.email}
                          {p.recipientOrg && ` · ${p.recipientOrg.name}${p.recipientOrg.cvr ? ` (CVR ${p.recipientOrg.cvr})` : ""}`} · {m(p.amount, p.currency)}
                          {p.recipientOrg?.payoutReference && <span className="text-ink-4"> · ref {p.recipientOrg.payoutReference}</span>}
                        </span>
                        {p.status === "PENDING" && b.status === "PAID" ? (
                          <form action={markPayoutPaid} className="flex gap-1">
                            <input type="hidden" name="payoutId" value={p.id} />
                            <input name="externalRef" placeholder={t("payoutRef")} className="input max-w-[140px] py-1 text-xs" />
                            <SubmitButton className="btn-ghost px-2 py-1 text-xs">{t("markPayoutPaid")}</SubmitButton>
                          </form>
                        ) : (
                          <Badge tone={p.status === "PAID" ? "green" : "amber"}>{tb(`payoutStatus.${p.status}`)}</Badge>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
