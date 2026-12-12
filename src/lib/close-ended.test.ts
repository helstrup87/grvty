import { describe, expect, it } from "vitest";
import { isPastEnd } from "./ongoing";

describe("automatisk lukning", () => {
  const now = new Date("2027-01-12T06:15:00Z");
  it("lukker ikke på slutdatoen, for den er sidste arbejdsdag", () => {
    expect(isPastEnd(new Date("2027-01-12T00:00:00Z"), now)).toBe(false);
  });
  it("lukker dagen efter slutdatoen", () => {
    expect(isPastEnd(new Date("2027-01-11T00:00:00Z"), now)).toBe(true);
  });
  it("lukker ikke uden slutdato", () => {
    expect(isPastEnd(null, now)).toBe(false);
  });
});
