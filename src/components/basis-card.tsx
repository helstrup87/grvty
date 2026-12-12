import { getTranslations, getLocale } from "next-intl/server";
import type { Prisma } from "@prisma/client";
import { FileDown } from "lucide-react";
import { formatMoney, formatNumber, formatPct } from "@/lib/money";
import { Badge } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { decideBasis } from "@/app/(app)/billing/actions";

export type BasisFull = Prisma.InvoiceBasisGetPayload<{
  include: { lines: { include: { teamMember: { include: { user: true } } } }; payouts: { include: { recipient: true } }; invoice: true; milestone: true; leadUser: true; leadOrg: true };
}>;

export const basisTone = { DRAFT: "neutral", PENDING_CLIENT_APPROVAL: "amber", APPROVED: "violet", INVOICED: "cyan", PAID: "green", SETTLED: "green", CANCELLED: "pink" } as const;

export async function BasisCard({ b, canApprove, showInternal }: { b: BasisFull; canApprove: boolean; showInternal: boolean }) {
  const t = await getTranslations("billing");
  const tc = await getTranslations("common");
  const tt = await getTranslations("time");
  const locale = await getLocale();
  const m = (v: Prisma.Decimal) => formatMoney(v, b.currency, locale);
  return (
    <div className="rounded-xl border border-line p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-ink">{b.reference}</div>
          <div className="text-[12.5px] text-ink-3">
            {b.milestone
              ? `${t("milestone")}: ${b.milestone.title}`
              : `${b.periodStart?.toLocaleDateString(locale)} – ${b.periodEnd?.toLocaleDateString(locale)}`}
          </div>
        </div>
        <Badge tone={basisTone[b.status]}>{t(`statusShort.${b.status}`)}</Badge>
      </div>
      {b.leadUser && (
        <p className="mt-2 text-[12.5px] text-ink-3">
          {t("leadNote", { name: b.leadUser.name ?? b.leadUser.email, company: b.leadOrg?.name ?? "–" })}
        </p>
      )}
      {/* Linjer: rækker på mobil, tabel fra sm */}
      <ul className="mt-3 border-y border-line sm:hidden">
        {b.lines.map((l) => (
          <li key={l.id} className="flex items-start gap-3 border-t border-line py-2.5 first:border-t-0">
            <div className="min-w-0 flex-1">
              <div className="text-sm text-ink-2">{l.description}</div>
              <div className="num text-[12.5px] text-ink-4">
                {l.unit === "FIXED" ? t("milestone") : `${formatNumber(l.quantity, locale)} ${l.unit === "DAY" ? tt("days") : tt("hours")} × ${m(l.rate)}`}
              </div>
              {showInternal && (
                <div className="num text-[12px] text-ink-4">
                  {l.referralAmount.gt(0) && `${t("referral")} −${m(l.referralAmount)} · `}
                  {t("net")} {m(l.netToConsultant)}
                </div>
              )}
            </div>
            <span className="num shrink-0 font-semibold text-ink">{m(l.amount)}</span>
          </li>
        ))}
      </ul>
      <table className="table mt-3 max-sm:hidden">
        <thead>
          <tr>
            <th>{t("line")}</th>
            <th>{t("quantity")}</th>
            <th>{t("rate")}</th>
            <th className="text-right">{t("amount")}</th>
            {showInternal && <th className="text-right">{t("referral")}</th>}
            {showInternal && <th className="text-right">{t("net")}</th>}
          </tr>
        </thead>
        <tbody>
          {b.lines.map((l) => (
            <tr key={l.id}>
              <td>{l.description}</td>
              <td>{formatNumber(l.quantity, locale)} {l.unit === "FIXED" ? "" : l.unit === "DAY" ? tt("days") : tt("hours")}</td>
              <td>{m(l.rate)}</td>
              <td className="text-right">{m(l.amount)}</td>
              {showInternal && <td className="text-right text-ink-3">{l.referralAmount.gt(0) ? `−${m(l.referralAmount)}` : "–"}</td>}
              {showInternal && <td className="text-right">{m(l.netToConsultant)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="num mt-3 grid gap-1 text-sm sm:ml-auto sm:max-w-sm">
        <div className="flex justify-between"><dt className="text-ink-3">{t("consultantAmount")}</dt><dd>{m(b.consultantAmount)}</dd></div>
        <div className="flex justify-between"><dt className="text-ink-3">{t("fee", { rate: formatPct(b.feeRate, locale) })}</dt><dd>{m(b.feeAmount)}</dd></div>
        <div className="flex justify-between border-t border-line pt-1 font-semibold text-ink"><dt>{t("clientTotal")}</dt><dd>{m(b.clientTotal)}</dd></div>
        {showInternal && b.referralAmount.gt(0) && (
          <div className="flex justify-between text-xs text-ink-4"><dt>{t("referralPaidBy")}</dt><dd>{m(b.referralAmount)}</dd></div>
        )}
      </dl>
      {b.equityNote && <p className="mt-2 text-xs text-pink">{b.equityNote} · {t("equityNotCash")}</p>}
      {showInternal && b.payouts.length > 0 && (
        <div className="mt-3 text-xs text-ink-3">
          <div className="mb-1 text-ink-4">{t("payouts")}</div>
          <ul className="grid gap-1">
            {b.payouts.map((p) => (
              <li key={p.id} className="flex flex-wrap justify-between gap-x-3">
                <span>{p.recipient.name ?? p.recipient.email} · {t(`payoutKind.${p.kind}`)}</span>
                <span className="num">{m(p.amount)} · {t(`payoutStatus.${p.status}`)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {b.invoice && <div className="mt-1 text-xs text-ink-4">{t("invoiceRef")}: {b.invoice.externalRef ?? "–"}</div>}
      {canApprove && b.status === "PENDING_CLIENT_APPROVAL" && (
        <div className="mt-4 grid gap-2 sm:flex sm:flex-wrap sm:items-start">
          <form action={decideBasis}>
            <input type="hidden" name="basisId" value={b.id} />
            <input type="hidden" name="decision" value="APPROVE" />
            <SubmitButton className="btn-primary h-11 w-full sm:h-9 sm:w-auto" confirm={t("confirmApprove")}>{t("approveBasis")}</SubmitButton>
          </form>
          <details className="group sm:flex-1">
            <summary className="btn-ghost h-11 w-full cursor-pointer list-none justify-center sm:h-9 sm:w-auto group-open:hidden [&::-webkit-details-marker]:hidden">
              {tc("reject")}
            </summary>
            <form action={decideBasis} className="grid gap-2 sm:flex sm:items-center">
              <input type="hidden" name="basisId" value={b.id} />
              <input type="hidden" name="decision" value="REJECT" />
              <input name="reason" required placeholder={t("reasonHint")} aria-label={t("reason")} className="input h-11 sm:h-[38px] sm:max-w-xs" />
              <SubmitButton className="btn-danger h-11 w-full sm:h-9 sm:w-auto">{t("rejectBasis")}</SubmitButton>
            </form>
          </details>
        </div>
      )}
      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="text-[11px] text-ink-4">{t("vatNote")}</p>
        <a href={`/api/billing/${b.id}/pdf`} target="_blank" className="btn-secondary h-9 shrink-0 px-3 text-xs">
          <FileDown size={14} /> PDF
        </a>
      </div>
    </div>
  );
}

export const basisInclude = {
  lines: { include: { teamMember: { include: { user: true } } } },
  payouts: { include: { recipient: true } },
  invoice: true,
  leadUser: true,
  leadOrg: true,
  milestone: true,
} satisfies Prisma.InvoiceBasisInclude;
