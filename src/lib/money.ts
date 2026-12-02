import { Prisma } from "@prisma/client";

export const Decimal = Prisma.Decimal;
export type Decimal = Prisma.Decimal;
export type DecimalLike = Prisma.Decimal | number | string;

export function dec(v: DecimalLike | null | undefined): Prisma.Decimal {
  return new Prisma.Decimal(v ?? 0);
}

/** Round to 2 decimals, half away from zero (commercial rounding). */
export function round2(v: DecimalLike): Prisma.Decimal {
  return dec(v).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

export function formatMoney(v: DecimalLike | null | undefined, currency = "DKK", locale = "da") {
  if (v === null || v === undefined) return "–";
  return new Intl.NumberFormat(locale === "da" ? "da-DK" : "en-GB", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Number(dec(v).toFixed(2)));
}

export function formatNumber(v: DecimalLike | null | undefined, locale = "da", digits = 2) {
  if (v === null || v === undefined) return "–";
  return new Intl.NumberFormat(locale === "da" ? "da-DK" : "en-GB", { maximumFractionDigits: digits }).format(
    Number(dec(v).toFixed(digits)),
  );
}

export function formatPct(rate: DecimalLike, locale = "da") {
  // rate as fraction (0.03) → "3 %"
  return `${formatNumber(dec(rate).mul(100), locale, 2)} %`;
}
