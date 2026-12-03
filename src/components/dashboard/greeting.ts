import { getTranslations } from "next-intl/server";

/** "Godmorgen, Anna" / "God eftermiddag, Anna" – by the hour in Copenhagen. */
export async function greeting(name: string) {
  const t = await getTranslations("dash");
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Europe/Copenhagen" }).format(new Date()));
  const key = hour < 10 ? "morning" : hour < 17 ? "day" : "evening";
  return t(`greeting.${key}`, { name });
}
