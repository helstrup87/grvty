import type { CalendarWeek } from "@/lib/calendar";
import { CalendarEditor } from "./calendar-editor";
import { editorWeeks, type CalendarEditProps } from "./week-calendar";

/**
 * Kalenderen på mobil: ugerne side om side i en vandret stribe, man stryger igennem.
 * Samme dagfliser som WeekCalendar. Næste uge titter frem i kanten, så det er tydeligt, at der er mere.
 * Tryk på en dag, og valget folder sig ud under striben.
 */
export async function WeekStrip({ weeks, ...edit }: { weeks: CalendarWeek[] } & CalendarEditProps) {
  return <CalendarEditor variant="strip" weeks={await editorWeeks(weeks)} {...edit} />;
}
