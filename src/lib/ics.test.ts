import { describe, expect, it } from "vitest";
import { buildIcs, feedEvents, foldLine, icsText, type FeedDay } from "./ics";

const day = (iso: string, kind: FeedDay["kind"], label: string | null = null): FeedDay => ({ date: new Date(`${iso}T00:00:00Z`), kind, label });
const title = (d: FeedDay) => (d.kind === "off" ? "Ikke tilgængelig" : d.kind === "consulting" ? `${d.label} · konsulentdag` : d.kind === "equity" ? "Startup" : null);

describe("feedEvents", () => {
  it("udelader fri og ledige dage", () => {
    const e = feedEvents([day("2027-01-04", "free"), day("2027-01-05", "open"), day("2027-01-06", "consulting", "Fable")], title);
    expect(e).toHaveLength(1);
    expect(e[0].title).toBe("Fable · konsulentdag");
  });
  it("slår ens dage i træk sammen, men ikke forskellige kunder", () => {
    const e = feedEvents([day("2027-01-04", "consulting", "Fable"), day("2027-01-05", "consulting", "Fable"), day("2027-01-06", "consulting", "Vela")], title);
    expect(e.map((x) => [x.title, x.start.toISOString().slice(0, 10), x.end.toISOString().slice(0, 10)])).toEqual([
      ["Fable · konsulentdag", "2027-01-04", "2027-01-06"],
      ["Vela · konsulentdag", "2027-01-06", "2027-01-07"],
    ]);
  });
  it("en ferie hen over weekenden bliver én begivenhed, konsulentdage gør ikke", () => {
    const off = feedEvents([day("2027-01-07", "off"), day("2027-01-08", "off"), day("2027-01-11", "off")], title);
    expect(off).toHaveLength(1);
    expect(off[0].end.toISOString().slice(0, 10)).toBe("2027-01-12");
    const cons = feedEvents([day("2027-01-08", "consulting", "Fable"), day("2027-01-11", "consulting", "Fable")], title);
    expect(cons).toHaveLength(2);
  });
});

describe("iCalendar-format", () => {
  it("escaper tekst", () => {
    expect(icsText("A, B; C\\D\nE")).toBe(String.raw`A\, B\; C\\D\nE`);
  });
  it("folder lange linjer uden at splitte æøå", () => {
    const long = "DESCRIPTION:" + "æ".repeat(60);
    const folded = foldLine(long);
    const enc = new TextEncoder();
    for (const l of folded.split("\r\n")) expect(enc.encode(l).length).toBeLessThanOrEqual(75);
    expect(folded.replace(/\r\n /g, "")).toBe(long);
  });
  it("bygger en gyldig kalender med heldagsbegivenheder", () => {
    const ics = buildIcs({
      name: "Grvty – din uge",
      events: feedEvents([day("2027-01-04", "consulting", "Fable"), day("2027-01-07", "equity")], title),
      now: new Date("2027-01-01T12:00:00Z"),
      uidSeed: "abc",
      description: () => "Ret dagen: https://app.grvty.dk/dashboard",
    });
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("DTSTART;VALUE=DATE:20270104\r\nDTEND;VALUE=DATE:20270105");
    expect(ics).toContain("UID:20270104-consulting-abc@grvty");
    expect(ics).toContain("DTSTAMP:20270101T120000Z");
    expect(ics).toContain("TRANSP:TRANSPARENT");
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
  });
});
