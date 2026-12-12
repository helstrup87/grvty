import { describe, expect, it } from "vitest";
import { matchFit, needDayRate, needPerWeek } from "./match-fit";

const now = new Date("2027-01-04T10:00:00Z"); // mandag
const need = { capabilities: ["Økonomistyring", "Budget", "Business Central"], effortDays: 36, durationWeeks: 12, budgetMin: 288000, budgetMax: 360000, startDate: new Date("2027-01-11T00:00:00Z") };
const anna = {
  capabilities: ["Økonomistyring", "Budget og forecast", "Business Central"],
  weekPattern: { mon: "CONSULTING", tue: "CONSULTING", wed: "CONSULTING", thu: "STARTUP", fri: "FREE" },
  dayRate: 9500,
  availableFrom: null,
  unavailableMonths: [],
};

describe("behov", () => {
  it("dage om ugen og dagsbudget udledes af anslået arbejde", () => {
    expect(needPerWeek(need)).toBe(3);
    expect(needDayRate(need)).toEqual({ min: 8000, max: 10000 });
    expect(needPerWeek({ capabilities: [] })).toBeNull();
  });
});

describe("matchFit", () => {
  it("god pasform på alle fire punkter", () => {
    const f = matchFit(need, anna, [], now);
    expect(f.skills).toMatchObject({ level: "ok", total: 3 });
    expect(f.skills.matched).toHaveLength(3);
    expect(f.time).toMatchObject({ level: "ok", need: 3, have: 3 });
    expect(f.rate).toMatchObject({ level: "ok", upper: true });
    expect(f.start.level).toBe("ok");
    expect(f.week[0].date.toISOString().slice(0, 10)).toBe("2027-01-11");
  });
  it("en fridag i startugen trækker tiden ned", () => {
    const f = matchFit(need, anna, [{ date: new Date("2027-01-12T00:00:00Z"), role: "OFF" }], now);
    expect(f.time).toMatchObject({ level: "mid", have: 2, off: 1 });
    expect(f.week[1].off).toBe(true);
  });
  it("pris over budget og sen start", () => {
    const f = matchFit(need, { ...anna, dayRate: 11500, availableFrom: new Date("2027-03-15T00:00:00Z") }, [], now);
    expect(f.rate.level).toBe("no");
    expect(f.start.level).toBe("no");
  });
  it("ingen fast uge, ingen pris og ingen krav giver gul", () => {
    const f = matchFit({ capabilities: [] }, { capabilities: ["Excel"], weekPattern: {}, unavailableMonths: [1] }, [], now);
    expect([f.skills.level, f.time.level, f.rate.level]).toEqual(["mid", "mid", "mid"]);
    expect(f.start.level).toBe("no");
  });
  it("ingen overlap i kompetencer er rødt", () => {
    expect(matchFit(need, { ...anna, capabilities: ["Controlling"] }, [], now).skills.level).toBe("no");
  });
});
