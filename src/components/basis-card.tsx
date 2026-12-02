import { getTranslations, getLocale } from "next-intl/server";
import type { Prisma } from "@prisma/client";
import { formatMoney, formatNumber, formatPct } from "@/lib/money";
import { Badge } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { decideBasis } from "@/app/(app)/billing/actions";

export type BasisFull = Prisma.InvoiceBasisGetPayload<{
  include: { lines: { include: { teamMember: { include: { user: true } } } }; payouts: { include: { recipient: true } }; invoice: true; milestone: true };
}>;

const tones = { DRAFT: "neutral", PENDING_CLIENT_APPROVAL: "amber", APPROVED: "violet", INVOICED: "cyan", PAID: "green", SETTLED: "green", CANCELLED: "pink" } as const;

export async function BasisCard({ b, canApprove, showInternal }: { b: BasisFull; canApprove: boolean; showInternal: boolean }) {
  const t = await getTranslations("billing");
  const tc = await getTranslations("common");
  const tt = await getTranslations("time");
  const locale = await getLocale();
  const m = (v: Prisma.Decimal) => formatMoney(v, b.currency, locale);
  return (
    <div className="rounded-xl border border-line p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-semibold text-ink">
          {b.reference} ·{" "}
          {b.milestone
            ? `${t("milestone")}: ${b.milestone.title}`
            : `${b.periodStart?.toLocaleDateString(locale)} – ${b.periodEnd?.toLocaleDateString(locale)}`}
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={tones[b.status]}>{t(`status.${b.status}`)}</Badge>
          <a href={`/api/billing/${b.id}/pdf`} target="_blank" className="text-xs text-lilac underline">PDF</a>
        </div>
      </div>
      <table className="table mt-3">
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
      <dl className="mt-3 grid gap-1 text-sm sm:ml-auto sm:max-w-sm">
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
          {t("payouts")}: {b.payouts.map((p) => `${p.recipient.name ?? p.recipient.email} (${t(`payoutKind.${p.kind}`)}) ${m(p.amount)} – ${t(`payoutStatus.${p.status}`)}`).join(" · ")}
        </div>
      )}
      {b.invoice && <div className="mt-1 text-xs text-ink-4">{t("invoiceRef")}: {b.invoice.externalRef ?? "–"}</div>}
      {canApprove && b.status === "PENDING_CLIENT_APPROVAL" && (
        <div className="mt-4 flex flex-wrap gap-2">
          <form action={decideBasis}>
            <input type="hidden" name="basisId" value={b.id} />
            <input type="hidden" name="decision" value="APPROVE" />
            <SubmitButton confirm={t("confirmApprove")}>{t("approveBasis")}</SubmitButton>
          </form>
          <form action={decideBasis} className="flex gap-2">
            <input type="hidden" name="basisId" value={b.id} />
            <input type="hidden" name="decision" value="REJECT" />
            <input name="reason" placeholder={t("reason")} className="input max-w-xs py-2" />
            <SubmitButton className="btn-ghost">{tc("reject")}</SubmitButton>
          </form>
        </div>
      )}
      <p className="mt-2 text-[11px] text-ink-4">{t("vatNote")}</p>
    </div>
  );
}

export const basisInclude = {
  lines: { include: { teamMember: { include: { user: true } } } },
  payouts: { include: { recipient: true } },
  invoice: true,
  milestone: true,
} satisfies Prisma.InvoiceBasisInclude;
