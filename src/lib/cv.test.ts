import { describe, expect, it, vi } from "vitest";
vi.mock("./db", () => ({ db: {} }));
import { approveChecklist, cleanSkills, cvStrength, orderedSkills, parseMonth, splitDescription, withoutDraft } from "./cv";

const base = {
  headline: "Interim CFO",
  summary: "x".repeat(130),
  capabilities: ["Økonomistyring", "Budget", "IFRS 16", "Due diligence", "M&A"],
  topSkills: ["Budget", "IFRS 16", "M&A"],
  cvDraft: {},
  dayRate: null,
  hourlyRate: null,
  weekPattern: { mon: "CONSULTING", tue: "FREE" },
} as never as Parameters<typeof cvStrength>[0];
const role = (confirmed: boolean, results: string[] = []) => ({ confirmed, results, isCase: false });

describe("cvStrength", () => {
  it("tæller de seks kriterier og peger på det næste", () => {
    const s = cvStrength(base, [role(true, ["Lukketid 5 dage"]), role(true)]);
    expect(s.total).toBe(6);
    expect(s.score).toBe(5);
    expect(s.next).toBe("results");
  });
  it("et ubekræftet AI-udkast tæller ikke", () => {
    const s = cvStrength({ ...base, cvDraft: { headline: "AI" } } as never, []);
    expect(s.items.find((i) => i.key === "headline")!.done).toBe(false);
    expect(s.items.find((i) => i.key === "roles")!.done).toBe(false);
  });
});

describe("approveChecklist", () => {
  it("kræver bekræftet rolle og vilkår", () => {
    expect(approveChecklist(base, [role(false)]).ready).toBe(false);
    const ok = approveChecklist({ ...base, dayRate: 9000 } as never, [role(true)]);
    expect(ok.items.map((i) => i.done)).toEqual([true, true, true, true]);
    expect(ok.ready).toBe(true);
  });
  it("en uge uden arbejdsdage er ikke nok", () => {
    const r = approveChecklist({ ...base, dayRate: 9000, weekPattern: { mon: "FREE" } } as never, [role(true)]);
    expect(r.items.find((i) => i.key === "terms")!.done).toBe(false);
  });
});

describe("hjælpere", () => {
  it("top 5 vises først og skal findes blandt kompetencerne", () => {
    expect(orderedSkills({ capabilities: ["A", "B", "C"], topSkills: ["C", "X"] })).toEqual({ top: ["C"], rest: ["A", "B"] });
  });
  it("renser og fjerner dubletter uden hensyn til store bogstaver", () => {
    expect(cleanSkills([" Budget ", "budget", "", "IFRS  16"])).toEqual(["Budget", "IFRS 16"]);
  });
  it("læser måneder fra month-felter", () => {
    expect(parseMonth("2024-03")?.toISOString()).toBe("2024-03-01T00:00:00.000Z");
    expect(parseMonth("2024-13")).toBeNull();
    expect(parseMonth("")).toBeNull();
  });
  it("punkttegn bliver til resultater", () => {
    expect(splitDescription("Ansvar for økonomi\n• Lukketid fra 12 til 5 dage\n- Ny ERP i 3 lande")).toEqual({
      description: "Ansvar for økonomi",
      results: ["Lukketid fra 12 til 5 dage", "Ny ERP i 3 lande"],
    });
  });
  it("fjerner bekræftede nøgler fra udkastet", () => {
    expect(withoutDraft({ headline: "a", summary: "b" }, ["headline"])).toEqual({ summary: "b" });
  });
});
