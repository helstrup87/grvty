import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { NotLinkedInExportError, parseCsv, parseLinkedInExport, parseLinkedInMonth, readLinkedInZip } from "./linkedin";

const positions = [
  "Company Name,Title,Description,Location,Started On,Finished On",
  'Nordlys Logistik,Økonomichef,"Ansvar for koncernøkonomi',
  '• Ny ERP i 3 lande","Aarhus, Danmark",jan. 2019,mar. 2024',
  'Fable A/S,Interim CFO,"Månedslukning, ""hurtig""",København,Mar 2024,',
].join("\r\n");

describe("parseCsv", () => {
  it("håndterer citationstegn, kommaer og linjeskift i felter", () => {
    const rows = parseCsv('a,b\n"x, y","sagde ""hej""\nnæste linje"\n');
    expect(rows).toEqual([["a", "b"], ["x, y", 'sagde "hej"\nnæste linje']]);
  });
});

describe("parseLinkedInMonth", () => {
  it("forstår engelske og danske måneder", () => {
    expect(parseLinkedInMonth("Mar 2024")?.toISOString().slice(0, 7)).toBe("2024-03");
    expect(parseLinkedInMonth("maj 2020")?.toISOString().slice(0, 7)).toBe("2020-05");
    expect(parseLinkedInMonth("okt. 2018")?.toISOString().slice(0, 7)).toBe("2018-10");
    expect(parseLinkedInMonth("2015")?.toISOString().slice(0, 7)).toBe("2015-01");
    expect(parseLinkedInMonth("")).toBeNull();
    expect(parseLinkedInMonth("snart")).toBeNull();
  });
});

describe("parseLinkedInExport", () => {
  it("bygger roller, kompetencer og profil", () => {
    const r = parseLinkedInExport({
      "profile.csv": "First Name,Last Name,Headline,Summary,Industry\nAnna,Holm,Interim CFO,Erfaren CFO,Logistik",
      "positions.csv": positions,
      "skills.csv": "Name\nBudget\nbudget\nIFRS 16",
      "education.csv": "School Name,Start Date,End Date,Notes,Degree Name,Activities\nCBS,2004,2009,,Cand.merc.aud,",
      "languages.csv": "Name,Proficiency\nDansk,Native\nEngelsk,Full professional",
      "certifications.csv": "Name,Url,Authority,Started On,Finished On,License Number\nPRINCE2,,Axelos,,,",
    });
    expect(r.name).toBe("Anna Holm");
    expect(r.headline).toBe("Interim CFO");
    expect(r.industries).toEqual(["Logistik"]);
    expect(r.experiences.map((e) => e.title)).toEqual(["Interim CFO", "Økonomichef"]);
    expect(r.experiences[0].endDate).toBeNull();
    expect(r.experiences[1]).toMatchObject({ organisation: "Nordlys Logistik", description: "Ansvar for koncernøkonomi", results: ["Ny ERP i 3 lande"] });
    expect(r.experiences[1].startDate?.toISOString().slice(0, 7)).toBe("2019-01");
    expect(r.skills).toEqual(["Budget", "IFRS 16"]);
    expect(r.education).toBe("Cand.merc.aud, CBS (2004–2009)");
    expect(r.languages).toEqual(["Dansk", "Engelsk"]);
    expect(r.certifications).toEqual([{ name: "PRINCE2", issuer: "Axelos" }]);
  });
});

describe("readLinkedInZip", () => {
  it("læser kun de kendte filer, også i undermapper", async () => {
    const zip = new JSZip();
    zip.file("Basic_LinkedInDataExport/Positions.csv", positions);
    zip.file("Basic_LinkedInDataExport/messages.csv", "From,To\nx,y");
    const r = await readLinkedInZip(await zip.generateAsync({ type: "nodebuffer" }));
    expect(r.experiences).toHaveLength(2);
  });
  it("afviser en zip, der ikke er en LinkedIn-eksport", async () => {
    const zip = new JSZip();
    zip.file("noter.txt", "hej");
    await expect(readLinkedInZip(await zip.generateAsync({ type: "nodebuffer" }))).rejects.toBeInstanceOf(NotLinkedInExportError);
    await expect(readLinkedInZip(Buffer.from("ikke en zip"))).rejects.toBeInstanceOf(NotLinkedInExportError);
  });
});
