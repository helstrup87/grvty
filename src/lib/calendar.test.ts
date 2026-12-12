import { describe, expect, it, vi } from "vitest";
vi.mock("./db", () => ({ db: {} }));
import { buildCalendar, daysSince, weekCheckDue } from "./calendar";

const base = {
  pattern: { mon: "CONSULTING", tue: "CONSULTING", wed: "FRACTIONAL", thu: "STARTUP", fri: "FREE" } as const,
  unavailableMonths: [] as number[],
  exceptions: [] as { date: Date; role: string }[],
  cashNames: ["Fable", "Vela"],
  equityName: "Startup",
  matchScore: null,
  hasMatch: false,
  today: new Date("2027-01-06T10:00:00Z"), // onsdag i uge 1
  weeks: 2,
};

describe("buildCalendar", () => {
  it("følger den faste uge uden undtagelser", () => {
    const w = buildCalendar(base);
    expect(w[0].start.toISOString().slice(0, 10)).toBe("2027-01-04");
    expect(w[0].days.map((d) => d.kind)).toEqual(["consulting", "consulting", "fractional", "equity", "free"]);
    expect(w[0].days.map((d) => d.label)).toEqual(["Fable", "Vela", "Fable", "Startup", null]);
    expect(w[0].days[2].today).toBe(true);
    expect(w[0].days.every((d) => !d.exception)).toBe(true);
  });

  it("lægger en undtagelse oven på mønsteret for én dato", () => {
    const w = buildCalendar({ ...base, exceptions: [{ date: new Date("2027-01-14T00:00:00Z"), role: "OFF" }] });
    const thu = w[1].days[3];
    expect(thu.kind).toBe("off");
    expect(thu.role).toBe("OFF");
    expect(thu.patternRole).toBe("STARTUP");
    expect(thu.exception).toBe(true);
    expect(w[0].days[3].kind).toBe("equity");
  });

  it("en undtagelse vinder over en utilgængelig måned", () => {
    const w = buildCalendar({ ...base, unavailableMonths: [1], exceptions: [{ date: new Date("2027-01-04T00:00:00Z"), role: "CONSULTING" }] });
    expect(w[0].days[0].kind).toBe("consulting");
    expect(w[0].days[0].patternRole).toBe("OFF");
    expect(w[0].days[1].kind).toBe("off");
  });

  it("ignorerer ukendte roller og undtagelser lig mønsteret", () => {
    const w = buildCalendar({
      ...base,
      exceptions: [
        { date: new Date("2027-01-04T00:00:00Z"), role: "NOPE" },
        { date: new Date("2027-01-05T00:00:00Z"), role: "CONSULTING" },
      ],
    });
    expect(w[0].days[0].kind).toBe("consulting");
    expect(w[0].days[1].exception).toBe(false);
  });

  it("en fri dag, der bliver konsulentdag uden opgaver, er ledig", () => {
    const w = buildCalendar({ ...base, cashNames: [], exceptions: [{ date: new Date("2027-01-08T00:00:00Z"), role: "CONSULTING" }] });
    expect(w[0].days[4].kind).toBe("open");
  });
});

describe("ugens tjek", () => {
  it("vises kun fredag til søndag", () => {
    expect(weekCheckDue(null, new Date("2027-01-07T12:00:00Z"))).toBe(false); // torsdag
    expect(weekCheckDue(null, new Date("2027-01-08T12:00:00Z"))).toBe(true); // fredag
    expect(weekCheckDue(null, new Date("2027-01-10T12:00:00Z"))).toBe(true); // søndag
    expect(weekCheckDue(null, new Date("2027-01-11T12:00:00Z"))).toBe(false); // mandag
  });
  it("forsvinder, når næste uge er bekræftet efter fredag", () => {
    const sat = new Date("2027-01-09T12:00:00Z");
    expect(weekCheckDue(new Date("2027-01-08T08:00:00Z"), sat)).toBe(false);
    expect(weekCheckDue(new Date("2027-01-07T20:00:00Z"), sat)).toBe(true);
  });
  it("tæller hele dage siden bekræftelsen", () => {
    expect(daysSince(null)).toBeNull();
    expect(daysSince(new Date("2027-01-08T23:00:00Z"), new Date("2027-01-09T01:00:00Z"))).toBe(1);
    expect(daysSince(new Date("2027-01-09T01:00:00Z"), new Date("2027-01-09T20:00:00Z"))).toBe(0);
  });
});
