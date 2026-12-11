import { describe, expect, it, vi } from "vitest";

vi.mock("./db", () => ({ db: {} }));
vi.mock("next/headers", () => ({ cookies: async () => ({ set() {} }) }));

const { hashPassword, verifyPassword, checkNewPassword } = await import("./password");

describe("adgangskode", () => {
  it("hasher med salt og verificerer", async () => {
    const a = await hashPassword("en lang og god sætning");
    const b = await hashPassword("en lang og god sætning");
    expect(a).not.toBe(b);
    expect(a.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("en lang og god sætning", a)).toBe(true);
    expect(await verifyPassword("en lang og god sætning!", a)).toBe(false);
  });

  it("afviser ukendt format", async () => {
    expect(await verifyPassword("x", "bcrypt$abc")).toBe(false);
  });

  it("tjekker regler for ny kode", () => {
    expect(checkNewPassword("kort", "kort", "jon@grvty.dk")).toBe("short");
    expect(checkNewPassword("tilstrækkeligt lang", "noget andet", "jon@grvty.dk")).toBe("mismatch");
    expect(checkNewPassword("annahansen2026", "annahansen2026", "annahansen@firma.dk")).toBe("email");
    expect(checkNewPassword("x".repeat(201), "x".repeat(201), "a@b.dk")).toBe("long");
    expect(checkNewPassword("blå hest på taget", "blå hest på taget", "jon@grvty.dk")).toBeNull();
  });
});
