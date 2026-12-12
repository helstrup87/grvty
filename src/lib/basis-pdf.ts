import { LineCapStyle, PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { MARK_SEGMENTS, MARK_SEGMENT_STROKE, LOCKUP, WORDMARK_D } from "@/components/brand-paths";
import type { BasisFull } from "@/components/basis-card";
import { formatMoney, formatNumber, formatPct } from "./money";

const clean = (s: string) => s.replace(/[^\x20-\x7E\xA0-\xFF–—‘’“”•…€]/g, "?");

export async function renderBasisPdf(b: BasisFull & { assignment: { reference: string; title: string; clientOrg: { name: string; cvr: string | null } | null } }, locale: string, internal: boolean) {
  const da = locale !== "en";
  const L = (d: string, e: string) => (da ? d : e);
  const doc = await PDFDocument.create();
  const page = doc.addPage([595.28, 841.89]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  let y = 790;
  const text = (s: string, x = 50, size = 10, f = font, color = rgb(0.1, 0.1, 0.15)) => {
    page.drawText(clean(s), { x, y, size, font: f, color });
  };
  const right = (s: string, xRight: number, size = 10, f = font) => {
    const w = f.widthOfTextAtSize(clean(s), size);
    page.drawText(clean(s), { x: xRight - w, y, size, font: f });
  };
  const m = (v: { toString(): string }) => formatMoney(v.toString(), b.currency, locale);
  // Logo (lys version): mærket i gradient-segmenter, ordmærket i #07080C. Grundlinje på y, 18 pt.
  const ls = 18 / LOCKUP.unitsPerEm;
  for (const seg of MARK_SEGMENTS) {
    page.drawSvgPath(seg.d, { x: 50, y, scale: ls, borderColor: rgb(...seg.rgb), borderWidth: MARK_SEGMENT_STROKE, borderLineCap: LineCapStyle.Round });
  }
  page.drawSvgPath(WORDMARK_D, { x: 50 + LOCKUP.wordTx * ls, y, scale: ls, color: rgb(7 / 255, 8 / 255, 12 / 255) });
  y -= 26;
  text(L("Fakturagrundlag", "Invoice basis"), 50, 16, bold);
  y -= 18;
  text(`${b.reference} · ${b.assignment.reference} · ${b.assignment.title}`, 50, 10, font, rgb(0.4, 0.4, 0.5));
  y -= 14;
  text(
    `${L("Køber", "Buyer")}: ${b.assignment.clientOrg?.name ?? "–"}${b.assignment.clientOrg?.cvr ? ` (CVR ${b.assignment.clientOrg.cvr})` : ""} · ${
      b.milestone ? `${L("Milepæl", "Milestone")}: ${b.milestone.title}` : `${L("Periode", "Period")}: ${b.periodStart?.toISOString().slice(0, 10)} – ${b.periodEnd?.toISOString().slice(0, 10)}`
    }`,
  );
  y -= 14;
  text(`${L("Status", "Status")}: ${b.status}${b.approvedAt ? ` · ${L("godkendt", "approved")} ${b.approvedAt.toISOString().slice(0, 10)}` : ""}`);
  if (b.leadUser) {
    y -= 14;
    const who = `${b.leadUser.name ?? b.leadUser.email}${b.leadOrg ? `, ${b.leadOrg.name}${b.leadOrg.cvr ? ` (CVR ${b.leadOrg.cvr})` : ""}` : ""}`;
    text(`${L("Ledende sælger", "Lead seller")}: ${who}. ${L("Én leverance – linjerne er dokumentation pr. person.", "One delivery – the lines document each person.")}`, 50, 9);
  }
  y -= 30;
  text(L("Linje", "Line"), 50, 9, bold);
  text(L("Antal", "Qty"), 290, 9, bold);
  text(L("Sats", "Rate"), 350, 9, bold);
  right(L("Beløb", "Amount"), 545, 9, bold);
  y -= 6;
  page.drawLine({ start: { x: 50, y }, end: { x: 545, y }, thickness: 0.5, color: rgb(0.7, 0.7, 0.75) });
  y -= 14;
  for (const l of b.lines) {
    text(l.description.slice(0, 48));
    text(formatNumber(l.quantity, locale), 290);
    text(m(l.rate), 350);
    right(m(l.amount), 545);
    y -= 14;
    if (internal && l.referralAmount.gt(0)) {
      text(`  ${L("Referral (fratrækkes sælger)", "Referral (deducted from seller)")}: -${m(l.referralAmount)} · ${L("netto", "net")} ${m(l.netToConsultant)}`, 50, 8, font, rgb(0.45, 0.45, 0.5));
      y -= 12;
    }
  }
  y -= 6;
  page.drawLine({ start: { x: 300, y }, end: { x: 545, y }, thickness: 0.5, color: rgb(0.7, 0.7, 0.75) });
  y -= 14;
  text(L("Sælgerhonorar", "Seller fees"), 300);
  right(m(b.consultantAmount), 545);
  y -= 14;
  text(`${L("Grvty-gebyr", "Grvty fee")} (${formatPct(b.feeRate, locale)})`, 300);
  right(m(b.feeAmount), 545);
  y -= 16;
  text(L("I alt ekskl. moms", "Total excl. VAT"), 300, 11, bold);
  right(m(b.clientTotal), 545, 11, bold);
  y -= 30;
  if (b.equityNote) {
    text(b.equityNote.slice(0, 110), 50, 8, font, rgb(0.55, 0.2, 0.45));
    y -= 12;
    text(L("Equity tælles aldrig som kontanter. Grvty faciliterer ikke overdragelse af ejerandele.", "Equity is never counted as cash. Grvty does not facilitate transfers of shares."), 50, 8, font, rgb(0.55, 0.2, 0.45));
    y -= 16;
  }
  text(
    L(
      "Pilot: Grundlaget godkendes af køberen i Grvty og faktureres manuelt via regnskabssystemet. Moms tillægges på fakturaen.",
      "Pilot: The basis is approved by the buyer in Grvty and invoiced manually via the accounting system. VAT is added on the invoice.",
    ),
    50,
    8,
    font,
    rgb(0.4, 0.4, 0.5),
  );
  return doc.save();
}
