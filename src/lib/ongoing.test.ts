import { describe, expect, it } from "vitest";
import { endDateAfterNotice, monthRange, ongoingTermsOf, toHours } from "./ongoing";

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
    expect(ongoingTermsOf({ pricingModel: "ONGOING", content: { ongoing: { capHoursPerMonth: 10, noticeDays: 30 } } })).toEqual({ capHoursPerMonth: 10, noticeDays: 30 });
    expect(ongoingTermsOf({ pricingModel: "ONGOING", content: {} })).toEqual({ capHoursPerMonth: null, noticeDays: null });
  });
});
