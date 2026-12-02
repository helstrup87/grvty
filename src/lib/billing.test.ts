import { describe, expect, it } from "vitest";
import { calculateBilling, cashShare, referralApplies, weekStart } from "./billing";

const base = {
  feeRate: "0.03",
  compensation: "CASH" as const,
  periodEnd: new Date("2026-03-31"),
  lines: [
    { teamMemberId: "t1", userId: "anna", description: "Anna", quantity: 10, rate: 8200, unit: "DAY" as const },
    { teamMemberId: "t2", userId: "bo", description: "Bo", quantity: 40, rate: 1100, unit: "HOUR" as const },
  ],
};

describe("calculateBilling", () => {
  it("adds the fee on top of the consultants' amount", () => {
    const r = calculateBilling(base);
    expect(r.consultantAmount.toFixed(2)).toBe("126000.00");
    expect(r.feeAmount.toFixed(2)).toBe("3780.00");
    expect(r.clientTotal.toFixed(2)).toBe("129780.00");
    expect(r.referralAmount.toFixed(2)).toBe("0.00");
  });

  it("deducts referral from consultants, not from the client price or fee", () => {
    const r = calculateBilling({
      ...base,
      referral: { referrerId: "carl", pct: 5, months: 12, startsAt: new Date("2026-01-01") },
    });
    expect(r.referralActive).toBe(true);
    expect(r.clientTotal.toFixed(2)).toBe("129780.00");
    expect(r.feeAmount.toFixed(2)).toBe("3780.00");
    expect(r.lines[0].referralAmount.toFixed(2)).toBe("4100.00");
    expect(r.lines[0].netToConsultant.toFixed(2)).toBe("77900.00");
    expect(r.referralAmount.toFixed(2)).toBe("6300.00");
  });

  it("does not charge the referrer a referral on their own work", () => {
    const r = calculateBilling({
      ...base,
      referral: { referrerId: "anna", pct: 5, months: 12, startsAt: new Date("2026-01-01") },
    });
    expect(r.lines[0].referralAmount.toFixed(2)).toBe("0.00");
    expect(r.lines[1].referralAmount.toFixed(2)).toBe("2200.00");
  });

  it("stops referral after the agreed duration", () => {
    const r = calculateBilling({
      ...base,
      periodEnd: new Date("2027-02-28"),
      referral: { referrerId: "carl", pct: 5, months: 12, startsAt: new Date("2026-01-01") },
    });
    expect(r.referralActive).toBe(false);
    expect(r.referralAmount.toFixed(2)).toBe("0.00");
  });

  it("calculates fee and referral on the cash part only for hybrid", () => {
    const r = calculateBilling({
      ...base,
      compensation: "HYBRID",
      cashSharePct: 50,
      referral: { referrerId: "carl", pct: 10, months: 12, startsAt: new Date("2026-01-01") },
    });
    expect(r.consultantAmount.toFixed(2)).toBe("63000.00");
    expect(r.nonCashValue.toFixed(2)).toBe("63000.00");
    expect(r.feeAmount.toFixed(2)).toBe("1890.00");
    expect(r.referralAmount.toFixed(2)).toBe("6300.00");
  });

  it("bills nothing in cash for pure equity", () => {
    const r = calculateBilling({ ...base, compensation: "EQUITY" });
    expect(r.clientTotal.toFixed(2)).toBe("0.00");
    expect(r.nonCashValue.toFixed(2)).toBe("126000.00");
  });

  it("rounds commercially to two decimals", () => {
    const r = calculateBilling({
      ...base,
      lines: [{ teamMemberId: null, userId: "x", description: "x", quantity: "1.5", rate: "333.33", unit: "HOUR" }],
    });
    expect(r.consultantAmount.toFixed(2)).toBe("500.00");
    expect(r.feeAmount.toFixed(2)).toBe("15.00");
  });
});

describe("helpers", () => {
  it("cashShare validates hybrid share", () => {
    expect(() => cashShare("HYBRID", 120)).toThrow();
    expect(cashShare("HYBRID", 25).toString()).toBe("0.25");
  });
  it("referralApplies requires a referrer", () => {
    expect(referralApplies({ referrerId: null, pct: 5, months: 6, startsAt: new Date() }, new Date())).toBe(false);
  });
  it("weekStart returns Monday", () => {
    expect(weekStart(new Date("2026-12-02T12:00:00Z")).toISOString().slice(0, 10)).toBe("2026-11-30");
    expect(weekStart(new Date("2026-12-06T12:00:00Z")).toISOString().slice(0, 10)).toBe("2026-11-30");
  });
});
