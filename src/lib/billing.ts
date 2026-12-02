/**
 * Pure billing calculations for Grvty.
 *
 * Rules (see docs/SPEC.md §9–§11):
 * - The client pays the consultant's rate + Grvty's fee (fee is added on top).
 * - The fee rate is a snapshot per assignment / SoW version (default 3 %).
 * - Referral rewards are agreed per assignment (pct + duration), paid by the delivering
 *   consultants (deducted from their fee), never funded from Grvty's fee and never
 *   affecting the client's price. The referrer does not pay a reward to themself.
 * - Hybrid/equity: fee and referral are calculated on the CASH part only. Equity is
 *   recorded, never counted as cash, and Grvty does not facilitate equity transfers.
 */
import { dec, round2, type DecimalLike } from "./money";
import type { Prisma } from "@prisma/client";

export type CompensationKind = "CASH" | "HYBRID" | "EQUITY";

export interface BillingInputLine {
  teamMemberId: string | null;
  userId: string | null;
  description: string;
  quantity: DecimalLike;
  rate: DecimalLike; // full agreed value per unit
  unit: "HOUR" | "DAY" | "FIXED";
}

export interface BillingInput {
  lines: BillingInputLine[];
  feeRate: DecimalLike; // fraction, e.g. 0.03
  compensation: CompensationKind;
  cashSharePct?: DecimalLike | null; // for HYBRID, 0-100
  referral?: {
    referrerId: string | null;
    pct: DecimalLike; // 0-100
    months: number;
    startsAt: Date; // when the referral period starts (first SoW approval)
  } | null;
  periodEnd: Date; // the billed period's end – decides if referral still applies
}

export interface BillingLineResult {
  teamMemberId: string | null;
  userId: string | null;
  description: string;
  quantity: Prisma.Decimal;
  unit: "HOUR" | "DAY" | "FIXED";
  rate: Prisma.Decimal;
  fullValue: Prisma.Decimal; // quantity * rate
  amount: Prisma.Decimal; // cash part billed to the client for this consultant
  nonCashValue: Prisma.Decimal; // equity part (recorded only)
  referralAmount: Prisma.Decimal;
  netToConsultant: Prisma.Decimal;
}

export interface BillingResult {
  lines: BillingLineResult[];
  consultantAmount: Prisma.Decimal;
  feeAmount: Prisma.Decimal;
  clientTotal: Prisma.Decimal;
  referralAmount: Prisma.Decimal;
  nonCashValue: Prisma.Decimal;
  referralActive: boolean;
}

export function cashShare(compensation: CompensationKind, cashSharePct?: DecimalLike | null) {
  if (compensation === "CASH") return dec(1);
  if (compensation === "EQUITY") return dec(0);
  const pct = dec(cashSharePct ?? 0);
  if (pct.lt(0) || pct.gt(100)) throw new Error("cashSharePct must be between 0 and 100");
  return pct.div(100);
}

export function addMonths(d: Date, months: number) {
  const r = new Date(d);
  r.setMonth(r.getMonth() + months);
  return r;
}

export function referralApplies(referral: BillingInput["referral"], periodEnd: Date) {
  if (!referral || !referral.referrerId) return false;
  if (dec(referral.pct).lte(0) || referral.months <= 0) return false;
  return periodEnd < addMonths(referral.startsAt, referral.months) && periodEnd >= referral.startsAt;
}

export function calculateBilling(input: BillingInput): BillingResult {
  const share = cashShare(input.compensation, input.cashSharePct);
  const active = referralApplies(input.referral, input.periodEnd);
  const refPct = active ? dec(input.referral!.pct).div(100) : dec(0);

  const lines = input.lines.map<BillingLineResult>((l) => {
    const quantity = dec(l.quantity);
    const rate = dec(l.rate);
    const fullValue = round2(quantity.mul(rate));
    const amount = round2(fullValue.mul(share));
    const nonCashValue = fullValue.sub(amount);
    const isReferrer = active && l.userId !== null && l.userId === input.referral?.referrerId;
    const referralAmount = isReferrer ? dec(0) : round2(amount.mul(refPct));
    return {
      teamMemberId: l.teamMemberId,
      userId: l.userId,
      description: l.description,
      quantity,
      unit: l.unit,
      rate,
      fullValue,
      amount,
      nonCashValue,
      referralAmount,
      netToConsultant: amount.sub(referralAmount),
    };
  });

  const consultantAmount = lines.reduce((s, l) => s.add(l.amount), dec(0));
  const feeAmount = round2(consultantAmount.mul(dec(input.feeRate)));
  return {
    lines,
    consultantAmount,
    feeAmount,
    clientTotal: consultantAmount.add(feeAmount),
    referralAmount: lines.reduce((s, l) => s.add(l.referralAmount), dec(0)),
    nonCashValue: lines.reduce((s, l) => s.add(l.nonCashValue), dec(0)),
    referralActive: active,
  };
}

/** Monday (UTC date) of the ISO week containing d. */
export function weekStart(d: Date) {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = x.getUTCDay() || 7;
  x.setUTCDate(x.getUTCDate() - (day - 1));
  return x;
}

export function monthRange(year: number, month1to12: number) {
  const start = new Date(Date.UTC(year, month1to12 - 1, 1));
  const end = new Date(Date.UTC(year, month1to12, 0));
  return { start, end };
}
