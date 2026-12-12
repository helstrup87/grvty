import { describe, expect, it } from "vitest";
import { dec } from "./money";
import { leadProblem, payoutTargets, teamTermsOf } from "./team-model";

const team = [
  { userId: "a", company: "A ApS" },
  { userId: "b", company: null },
];

describe("teammodel", () => {
  it("er hver for sig, når SoW'en ikke siger andet", () => {
    expect(teamTermsOf({})).toEqual({ model: "INDIVIDUAL", leadUserId: null });
    expect(teamTermsOf({ team: { model: "LEAD", leadUserId: null } })).toEqual({ model: "INDIVIDUAL", leadUserId: null });
    expect(teamTermsOf({ team: { model: "LEAD", leadUserId: "a" } })).toEqual({ model: "LEAD", leadUserId: "a" });
  });
  it("kræver en ledende sælger med selskab på et team af mindst to", () => {
    expect(leadProblem({ model: "INDIVIDUAL", leadUserId: null }, team)).toBeNull();
    expect(leadProblem({ model: "LEAD", leadUserId: null }, team)).toBe("missing");
    expect(leadProblem({ model: "LEAD", leadUserId: "a" }, [team[0]])).toBe("tooFew");
    expect(leadProblem({ model: "LEAD", leadUserId: "x" }, team)).toBe("notOnTeam");
    expect(leadProblem({ model: "LEAD", leadUserId: "b" }, team)).toBe("noCompany");
    expect(leadProblem({ model: "LEAD", leadUserId: "a" }, team)).toBeNull();
  });
  it("samler udbetalingen hos den ledende sælger", () => {
    const lines = [
      { userId: "a", orgId: "oa", amount: dec(1000.5) },
      { userId: "b", orgId: "ob", amount: dec(500.25) },
      { userId: "c", orgId: null, amount: dec(0) },
    ];
    const plain = (xs: ReturnType<typeof payoutTargets>) => xs.map((x) => ({ ...x, amount: x.amount.toFixed(2) }));
    expect(plain(payoutTargets(lines, null))).toEqual([
      { userId: "a", orgId: "oa", amount: "1000.50" },
      { userId: "b", orgId: "ob", amount: "500.25" },
    ]);
    expect(plain(payoutTargets(lines, { userId: "a", orgId: "oa" }))).toEqual([{ userId: "a", orgId: "oa", amount: "1500.75" }]);
  });
});
