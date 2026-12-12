import { describe, expect, it } from "vitest";
import { rolesOf } from "./roles";

const org = (type: "CLIENT" | "SUPPLIER") => ({ organization: { type } }) as never;

describe("rolesOf", () => {
  it("konsulent uden køberorganisation er kun sælger", () => {
    expect(rolesOf({ accountType: "CONSULTANT", memberships: [org("SUPPLIER")] })).toEqual({ seller: true, buyer: false, both: false });
  });
  it("kunde med køberorganisation er kun køber", () => {
    expect(rolesOf({ accountType: "CLIENT", memberships: [org("CLIENT")] })).toEqual({ seller: false, buyer: true, both: false });
  });
  it("kunde bliver sælger, når profilen er godkendt – ikke før", () => {
    expect(rolesOf({ accountType: "CLIENT", memberships: [org("CLIENT")], profile: { status: "DRAFT" } }).seller).toBe(false);
    expect(rolesOf({ accountType: "CLIENT", memberships: [org("CLIENT")], profile: { status: "APPROVED" } }).both).toBe(true);
  });
  it("konsulent bliver køber via medlemskab af en køberorganisation", () => {
    expect(rolesOf({ accountType: "CONSULTANT", memberships: [org("CLIENT")] }).both).toBe(true);
  });
});
