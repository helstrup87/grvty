import { db } from "./db";
import { dec } from "./money";

export const DEFAULT_FEE_RATE = "0.03";

export async function getFeeRate() {
  const s = await db.platformSetting.findUnique({ where: { key: "feeRate" } });
  return dec((s?.value as string | undefined) ?? DEFAULT_FEE_RATE);
}

export async function setFeeRate(rate: string) {
  await db.platformSetting.upsert({
    where: { key: "feeRate" },
    update: { value: rate },
    create: { key: "feeRate", value: rate },
  });
}

/** Human-friendly sequential references, e.g. GR-2026-0007 / FG-2026-0012 */
export async function nextReference(prefix: "GR" | "FG") {
  const year = new Date().getFullYear();
  const key = `seq:${prefix}:${year}`;
  const n = await db.$transaction(async (tx) => {
    const cur = await tx.platformSetting.findUnique({ where: { key } });
    const next = ((cur?.value as number | undefined) ?? 0) + 1;
    await tx.platformSetting.upsert({ where: { key }, update: { value: next }, create: { key, value: next } });
    return next;
  });
  return `${prefix}-${year}-${String(n).padStart(4, "0")}`;
}
