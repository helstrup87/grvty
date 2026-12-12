import { describe, expect, it } from "vitest";
import { isTheme, themeOf } from "./theme";

describe("theme", () => {
  it("kender de tre valg", () => {
    expect(isTheme("dark")).toBe(true);
    expect(isTheme("light")).toBe(true);
    expect(isTheme("system")).toBe(true);
    expect(isTheme("sepia")).toBe(false);
    expect(isTheme(null)).toBe(false);
  });
  it("falder tilbage til mørk", () => {
    expect(themeOf("light")).toBe("light");
    expect(themeOf(undefined)).toBe("dark");
    expect(themeOf("x")).toBe("dark");
  });
});
