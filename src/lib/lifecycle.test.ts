import { describe, expect, it } from "vitest";
import { lifecycleIndex, type LifecycleInput } from "./lifecycle";

const base: LifecycleInput = { status: "DRAFT", scopingApprovedAt: null, hasMutualMatch: false, teamCount: 0, sowStatus: "NONE", hasTime: false, hasPaidBasis: false };

describe("lifecycleIndex", () => {
  it("starts at Scope for a draft", () => expect(lifecycleIndex(base)).toBe(0));
  it("is Match when open", () => expect(lifecycleIndex({ ...base, status: "OPEN" })).toBe(1));
  it("is Team when someone is proposed", () => expect(lifecycleIndex({ ...base, status: "OPEN", teamCount: 1 })).toBe(2));
  it("is SoW while the SoW is pending", () => expect(lifecycleIndex({ ...base, status: "CONTRACTING", teamCount: 1, sowStatus: "PENDING_APPROVAL" })).toBe(3));
  it("is Aktiv before any time is logged", () => expect(lifecycleIndex({ ...base, status: "ACTIVE", teamCount: 1, sowStatus: "APPROVED" })).toBe(4));
  it("never shows Betalt while active, even with a paid basis", () =>
    expect(lifecycleIndex({ ...base, status: "ACTIVE", teamCount: 1, sowStatus: "APPROVED", hasTime: true, hasPaidBasis: true })).toBe(5));
  it("is Betalt only when completed and paid", () => expect(lifecycleIndex({ ...base, status: "COMPLETED", hasTime: true, hasPaidBasis: true })).toBe(6));
});
