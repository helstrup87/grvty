import { describe, expect, it } from "vitest";
import { endDateAfterNotice, fitsFrame, monthRange, ongoingTermsOf, remainingHours, toHours } from "./ongoing";

describe("løbende med loft", () => {
  it("regner dage om til timer med 7,5 timer pr. dag", () => {
    expect(toHours(2, "DAY")).toBe(15);
    expect(toHours(3.5, "HOUR")).toBe(3.5);
    expect(toHours(1, "FIXED")).toBe(0);
  });
  it("finder måneden omkring en dato", () => {
    const { from, to } = monthRange(new Date("2026-12-31T23:00:00Z"));
    expect(from.toISOString().slice(0, 10)).toBe("2026-12-01");
    expect(to.toISOString().slice(0, 10)).toBe("2027-01-01");
  });
  it("lægger varslet til opsigelsesdatoen", () => {
    expect(endDateAfterNotice(new Date("2026-12-12T14:00:00Z"), 30).toISOString().slice(0, 10)).toBe("2027-01-11");
  });
  it("læser kun vilkår for løbende aftaler", () => {
    expect(ongoingTermsOf({ pricingModel: "TIME_AND_MATERIALS", content: {} })).toBeNull();
    expect(ongoingTermsOf({ pricingModel: "ONGOING", content: { ongoing: { capHoursPerMonth: 10, noticeDays: 30 } } })).toEqual({ capHoursPerMonth: 10, noticeDays: 30, hard: false });
    expect(ongoingTermsOf({ pricingModel: "ONGOING", content: {} })).toEqual({ capHoursPerMonth: null, noticeDays: null, hard: false });
  });
});

describe("timebank", () => {
  it("har hård ramme", () => {
    expect(ongoingTermsOf({ pricingModel: "TIMEBANK", content: { ongoing: { capHoursPerMonth: 40, noticeDays: 30 } } })).toEqual({ capHoursPerMonth: 40, noticeDays: 30, hard: true });
  });
  it("tillader op til rammen, ikke over", () => {
    expect(fitsFrame(32.5, 7.5, 40)).toBe(true);
    expect(fitsFrame(32.5, 7.6, 40)).toBe(false);
    expect(fitsFrame(0.1 + 0.2, 39.7, 40)).toBe(true);
  });
  it("regner resterende timer og går aldrig under nul", () => {
    expect(remainingHours(32.5, 40)).toBe(7.5);
    expect(remainingHours(45, 40)).toBe(0);
  });
});
