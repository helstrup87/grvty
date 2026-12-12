/** Udseende efter login. Forside, login, e-mails og brandmomenter er altid mørke (DESIGN.md › Tema). */
export const THEMES = ["dark", "light", "system"] as const;
export type Theme = (typeof THEMES)[number];
export const DEFAULT_THEME: Theme = "dark";

export function isTheme(v: unknown): v is Theme {
  return typeof v === "string" && (THEMES as readonly string[]).includes(v);
}

export function themeOf(v: unknown): Theme {
  return isTheme(v) ? v : DEFAULT_THEME;
}
