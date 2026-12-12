/**
 * Statement of Work – structure, default template (DA/EN), hashing and PDF export.
 * Standard templates support the process; they do not replace legal review.
 */
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { sha256, stableStringify } from "./crypto";
import { formatMoney, formatNumber } from "./money";
import type { AssignmentFull } from "./assignments";

export interface SowMilestone {
  title: string;
  amount: number;
  dueDate: string | null;
}

export interface SowContent {
  title: string;
  reference: string;
  parties: {
    client: { name: string; cvr: string | null; address: string | null };
    consultants: {
      userId: string;
      name: string;
      company: string | null;
      cvr: string | null;
      role: string | null;
      rate: string;
      unit: "HOUR" | "DAY" | "FIXED";
      allocation: string | null;
      plannedQuantity: string | null;
    }[];
  };
  background: string;
  objectives: string;
  deliverables: string[];
  startDate: string | null;
  durationWeeks: number | null;
  milestones: SowMilestone[];
  estimate: { effortDays: string | null; budgetMin: string | null; budgetMax: string | null; contingencyPct: string | null };
  dependencies: string[];
  risks: string[];
  responsibilities: { client: string; consultant: string };
  changeRules: string;
  confidentiality: string;
  intellectualProperty: string;
  location: string | null;
  compensation: { type: "CASH" | "HYBRID" | "EQUITY"; cashSharePct: string | null; equityTerms: string | null };
  changes: { number: number; title: string; description: string }[];
  /** Kun ved prismodel ONGOING og TIMEBANK: loft/ramme i timer pr. måned for hele teamet og opsigelsesvarsel i dage. */
  ongoing?: { capHoursPerMonth: number | null; noticeDays: number | null };
  /** Teammodel. Mangler feltet, er det "hver for sig". Se src/lib/team-model.ts. */
  team?: { model: "INDIVIDUAL" | "LEAD"; leadUserId: string | null };
}

const T = {
  da: {
    responsibilitiesClient:
      "Kunden stiller relevante personer, data og systemadgang til rådighed som beskrevet under afhængigheder, deltager i aftalte møder og godkender tid og leverancer rettidigt.",
    responsibilitiesConsultant:
      "Konsulenterne leverer de beskrevne leverancer professionelt og selvstændigt, registrerer tid løbende og informerer straks om risici, forsinkelser eller behov for ændringer.",
    changeRules:
      "Ændringer i omfang, budget eller tidsplan aftales via en ændringsanmodning (change request) i Grvty. Arbejde på en ændring påbegyndes først, når begge parter har godkendt den, og godkendte ændringer indgår i en ny version af dette SoW.",
    confidentiality:
      "Parterne behandler alle fortrolige oplysninger, som de modtager i forbindelse med opgaven, fortroligt – også efter opgavens afslutning.",
    ip: "Rettighederne til leverancer udarbejdet specifikt til Kunden overgår til Kunden ved betaling. Konsulenternes forudeksisterende viden, metoder og værktøjer forbliver deres egne.",
    disclaimer:
      "Standardskabelon fra Grvty. Skabeloner og AI understøtter processen, men erstatter ikke juridisk eller faglig rådgivning. Grvty er ikke part i leverancen og ansætter ikke konsulenterne.",
    equityNote:
      "Grvty formidler alene kontakten og registrerer parternes aftalte vilkår for equity- eller hybridaflønning. Grvty faciliterer ikke overdragelse af ejerandele, aktier eller optioner, holder ikke investeringer og yder ikke rådgivning herom. Equity kan ende med at være værdiløs og tælles aldrig som kontant indtægt. Gebyr og referral beregnes kun af kontantdelen.",
    feeText: (rate: string) =>
      `Grvtys gebyr på ${rate} beregnes af konsulenternes honorar (kontantdelen) og lægges oven i kundens pris. Kunden ser konsulentens sats plus Grvtys gebyr – ingen skjult avance.`,
    referralText: (name: string, pct: string, months: number) =>
      `${name} har bragt opgaven ind og modtager en referral-belønning på ${pct} % af det fakturerede konsulenthonorar (kontantdelen) i ${months} måneder fra første godkendelse. Belønningen betales af de leverende konsulenter (fratrækkes deres honorar) og påvirker ikke kundens pris.`,
    noReferral: "Ingen referral-aftale.",
  },
  en: {
    responsibilitiesClient:
      "The Client provides relevant people, data and system access as described under dependencies, participates in agreed meetings and approves time and deliverables in a timely manner.",
    responsibilitiesConsultant:
      "The consultants deliver the described deliverables professionally and independently, log time continuously and immediately inform about risks, delays or the need for changes.",
    changeRules:
      "Changes to scope, budget or timeline are agreed through a change request in Grvty. Work on a change starts only once both parties have approved it, and approved changes are included in a new version of this SoW.",
    confidentiality:
      "The parties keep all confidential information received in connection with the assignment confidential – also after the assignment ends.",
    ip: "Rights to deliverables created specifically for the Client pass to the Client upon payment. The consultants' pre-existing know-how, methods and tools remain their own.",
    disclaimer:
      "Standard template from Grvty. Templates and AI support the process but do not replace legal or professional advice. Grvty is not a party to the delivery and does not employ the consultants.",
    equityNote:
      "Grvty only facilitates the connection and records the parties' agreed terms for equity or hybrid compensation. Grvty does not facilitate transfers of shares or options, does not hold investments and does not advise on them. Equity may ultimately have no value and is never counted as cash income. Fee and referral are calculated on the cash part only.",
    feeText: (rate: string) =>
      `Grvty's fee of ${rate} is calculated on the consultants' fees (cash part) and added on top of the Client's price. The Client sees the consultant's rate plus Grvty's fee – no hidden markup.`,
    referralText: (name: string, pct: string, months: number) =>
      `${name} brought in the assignment and receives a referral reward of ${pct} % of the invoiced consultant fees (cash part) for ${months} months from first approval. The reward is paid by the delivering consultants (deducted from their fees) and does not affect the Client's price.`,
    noReferral: "No referral agreement.",
  },
};

export function sowTexts(locale: string) {
  return locale === "en" ? T.en : T.da;
}

export function buildSowContent(a: AssignmentFull, locale: string, previous?: SowContent | null): SowContent {
  const tx = sowTexts(locale);
  const consultants = a.team
    .filter((t) => t.status !== "REMOVED")
    .map((t) => ({
      userId: t.userId,
      name: t.user.name ?? t.user.email,
      company: t.supplierOrg?.name ?? null,
      cvr: t.supplierOrg?.cvr ?? null,
      role: t.roleTitle,
      rate: t.rate.toString(),
      unit: t.rateUnit,
      allocation: t.allocation,
      plannedQuantity: t.plannedQuantity?.toString() ?? null,
    }));
  const client = a.clientOrg
    ? {
        name: a.clientOrg.name,
        cvr: a.clientOrg.cvr,
        address: [a.clientOrg.address, a.clientOrg.postalCode, a.clientOrg.city].filter(Boolean).join(", ") || null,
      }
    : { name: a.clientContactName ?? a.clientContactEmail ?? "—", cvr: null, address: null };
  return {
    title: a.title,
    reference: a.reference,
    parties: { client, consultants },
    background: previous?.background ?? a.businessProblem ?? a.description ?? "",
    objectives: previous?.objectives ?? a.expectedOutcome ?? "",
    deliverables: previous?.deliverables ?? a.deliverables,
    startDate: previous?.startDate ?? a.startDate?.toISOString().slice(0, 10) ?? null,
    durationWeeks: previous?.durationWeeks ?? a.durationWeeks,
    milestones: previous?.milestones ?? [],
    estimate: {
      effortDays: a.effortDays?.toString() ?? null,
      budgetMin: a.budgetMin?.toString() ?? null,
      budgetMax: a.budgetMax?.toString() ?? null,
      contingencyPct: a.contingencyPct?.toString() ?? null,
    },
    dependencies: previous?.dependencies ?? a.dependencies,
    risks: previous?.risks ?? a.risks,
    responsibilities: previous?.responsibilities ?? { client: tx.responsibilitiesClient, consultant: tx.responsibilitiesConsultant },
    changeRules: previous?.changeRules ?? tx.changeRules,
    confidentiality: previous?.confidentiality ?? tx.confidentiality,
    intellectualProperty: previous?.intellectualProperty ?? tx.ip,
    location: a.location,
    compensation: {
      type: a.compensationType,
      cashSharePct: a.cashSharePct?.toString() ?? null,
      equityTerms: a.equityTerms,
    },
    changes: previous?.changes ?? [],
    ...(previous?.ongoing ? { ongoing: previous.ongoing } : {}),
    ...(previous?.team ? { team: previous.team } : {}),
  };
}

/** Hash over everything the parties approve: content + commercial terms. */
export function sowHash(v: {
  content: unknown;
  pricingModel: string;
  billingCycle: string;
  currency: string;
  feeRate: { toString(): string };
  referrerId: string | null;
  referralPct: { toString(): string } | null;
  referralMonths: number | null;
}) {
  return sha256(
    stableStringify({
      content: v.content,
      pricingModel: v.pricingModel,
      billingCycle: v.billingCycle,
      currency: v.currency,
      feeRate: v.feeRate.toString(),
      referrerId: v.referrerId,
      referralPct: v.referralPct?.toString() ?? null,
      referralMonths: v.referralMonths,
    }),
  );
}

// ─────────────────────────────────────────────────────────────
// PDF
// ─────────────────────────────────────────────────────────────

/** Standard PDF fonts use WinAnsi; replace characters it cannot encode. */
function winAnsi(s: string) {
  return s
    .replace(/[≤]/g, "<=")
    .replace(/[≥]/g, ">=")
    .replace(/[→]/g, "->")
    .replace(/[‐-‒]/g, "-")
    .replace(/[^\x20-\x7E\xA0-\xFF–—‘’“”•…€\n]/g, "?");
}

class PdfWriter {
  page!: PDFPage;
  y = 0;
  constructor(
    private doc: PDFDocument,
    private font: PDFFont,
    private bold: PDFFont,
  ) {
    this.newPage();
  }
  newPage() {
    this.page = this.doc.addPage([595.28, 841.89]);
    this.y = 790;
  }
  ensure(h: number) {
    if (this.y - h < 60) this.newPage();
  }
  text(s: string, opts: { size?: number; bold?: boolean; color?: [number, number, number]; indent?: number } = {}) {
    const size = opts.size ?? 10;
    const font = opts.bold ? this.bold : this.font;
    const maxWidth = 595.28 - 100 - (opts.indent ?? 0);
    for (const para of winAnsi(s).split("\n")) {
      const words = para.split(" ");
      let line = "";
      const flush = () => {
        this.ensure(size + 4);
        this.page.drawText(line, {
          x: 50 + (opts.indent ?? 0),
          y: this.y,
          size,
          font,
          color: rgb(...(opts.color ?? [0.1, 0.1, 0.15])),
        });
        this.y -= size + 4;
        line = "";
      };
      for (const w of words) {
        const test = line ? `${line} ${w}` : w;
        if (font.widthOfTextAtSize(test, size) > maxWidth && line) {
          flush();
          line = w;
        } else line = test;
      }
      flush();
    }
  }
  heading(s: string) {
    this.y -= 8;
    this.ensure(30);
    this.text(s, { size: 12, bold: true, color: [0.27, 0.15, 0.75] });
    this.y -= 2;
  }
  gap(h = 6) {
    this.y -= h;
  }
}

export async function renderSowPdf(opts: {
  content: SowContent;
  version: number;
  status: string;
  locale: string;
  pricingModel: string;
  billingCycle: string;
  currency: string;
  feeRate: string;
  referral: { name: string; pct: string; months: number } | null;
  contentHash: string | null;
  approvals: { name: string; party: string; at: Date; method: string; ip: string | null }[];
}) {
  const da = opts.locale !== "en";
  const tx = sowTexts(opts.locale);
  const L = (d: string, e: string) => (da ? d : e);
  const doc = await PDFDocument.create();
  doc.setTitle(`SoW ${opts.content.reference} v${opts.version}`);
  doc.setProducer("Grvty");
  const w = new PdfWriter(doc, await doc.embedFont(StandardFonts.Helvetica), await doc.embedFont(StandardFonts.HelveticaBold));
  const c = opts.content;
  const money = (v: string | number | null) => (v == null || v === "" ? "–" : formatMoney(v, opts.currency, opts.locale));
  const unit = (u: string) => (u === "HOUR" ? L("time", "hour") : u === "DAY" ? L("dag", "day") : L("fast pris", "fixed"));

  w.text("grvty", { size: 20, bold: true, color: [0.43, 0.23, 1] });
  w.text("Statement of Work", { size: 16, bold: true });
  w.text(`${c.title} · ${c.reference} · ${L("version", "version")} ${opts.version} · ${opts.status}`, { size: 10, color: [0.4, 0.4, 0.5] });
  w.gap(10);

  w.heading(L("1. Parter", "1. Parties"));
  w.text(`${L("Kunde", "Client")}: ${c.parties.client.name}${c.parties.client.cvr ? ` (CVR ${c.parties.client.cvr})` : ""}${c.parties.client.address ? `, ${c.parties.client.address}` : ""}`);
  for (const k of c.parties.consultants) {
    w.text(
      `${L("Konsulent", "Consultant")}: ${k.name}${k.company ? `, ${k.company}` : ""}${k.cvr ? ` (CVR ${k.cvr})` : ""}${k.role ? ` – ${k.role}` : ""} · ${money(k.rate)} / ${unit(k.unit)}${k.allocation ? ` · ${k.allocation}` : ""}`,
    );
  }
  const lead = c.team?.model === "LEAD" ? c.parties.consultants.find((k) => k.userId === c.team?.leadUserId) : undefined;
  if (lead) {
    w.text(
      `${L("Teammodel", "Team model")}: ${L("ledende sælger", "lead seller")} – ${lead.name}${lead.company ? `, ${lead.company}` : ""}. ${L(
        "Den ledende sælger er Kundens eneste modpart, og hele beløbet udbetales til den ledende sælgers selskab. Fordelingen mellem sælgerne sker uden for Grvty. De øvrige sælgere accepterer modellen ved deres godkendelse af denne SoW.",
        "The lead seller is the Client's only counterparty, and the whole amount is paid to the lead seller's company. The split between the sellers happens outside Grvty. The other sellers accept the model by approving this SoW.",
      )}`,
    );
  } else if (c.parties.consultants.length > 1) {
    w.text(`${L("Teammodel", "Team model")}: ${L("hver for sig – hver sælger afregnes og udbetales for sig", "individual – each seller is billed and paid separately")}`);
  }
  w.text(L("Formidlet via Grvty. Grvty er ikke part i leverancen.", "Facilitated by Grvty. Grvty is not a party to the delivery."), { size: 9, color: [0.4, 0.4, 0.5] });

  w.heading(L("2. Baggrund", "2. Background"));
  w.text(c.background || "–");
  w.heading(L("3. Formål og forventet resultat", "3. Objectives and expected outcome"));
  w.text(c.objectives || "–");
  w.heading(L("4. Leverancer", "4. Deliverables"));
  (c.deliverables.length ? c.deliverables : ["–"]).forEach((d) => w.text(`• ${d}`, { indent: 8 }));

  w.heading(L("5. Tidsplan og milepæle", "5. Timeline and milestones"));
  w.text(`${L("Start", "Start")}: ${c.startDate ?? "–"} · ${L("Varighed", "Duration")}: ${c.durationWeeks ?? "–"} ${L("uger", "weeks")}`);
  c.milestones.forEach((m) => w.text(`• ${m.title} – ${money(m.amount)}${m.dueDate ? ` (${m.dueDate})` : ""}`, { indent: 8 }));

  w.heading(L("6. Pris, estimat og afregning", "6. Price, estimate and billing"));
  w.text(
    `${L("Prismodel", "Pricing model")}: ${opts.pricingModel === "FIXED_MILESTONES" ? L("Fast pris med milepæle", "Fixed price with milestones") : opts.pricingModel === "ONGOING" ? L("Løbende med loft", "Ongoing with a cap") : opts.pricingModel === "TIMEBANK" ? L("Timebank med fast ramme", "Timebank with a fixed frame") : L("Tid og materialer", "Time and materials")} · ${L("Afregning", "Billing")}: ${opts.billingCycle === "MILESTONE" ? L("pr. milepæl", "per milestone") : L("månedligt", "monthly")}`,
  );
  if (opts.pricingModel === "ONGOING" || opts.pricingModel === "TIMEBANK") {
    const o = c.ongoing;
    const tb = opts.pricingModel === "TIMEBANK";
    w.text(
      `${tb ? L("Ramme", "Frame") : L("Loft", "Cap")}: ${o?.capHoursPerMonth != null ? `${formatNumber(o.capHoursPerMonth, opts.locale)} ${L("timer pr. måned for hele teamet", "hours per month for the whole team")}` : "–"} · ${L("Opsigelse", "Notice")}: ${o?.noticeDays != null ? `${o.noticeDays} ${L("dage", "days")}` : "–"}`,
    );
    w.text(
      L(
        tb
          ? "Aftalen løber og afregnes månedligt for registreret tid, til en af parterne opsiger den med det anførte varsel. Der kan ikke registreres tid ud over rammen i en måned; en større ramme kræver en ændringsanmodning, som Kunden godkender. Ubrugte timer overføres ikke og faktureres ikke."
          : "Aftalen løber og afregnes månedligt, til en af parterne opsiger den med det anførte varsel. Forbrug ud over loftet kræver en ændringsanmodning.",
        tb
          ? "The agreement runs and is billed monthly for logged time until either party terminates it with the stated notice. No time can be logged beyond the frame in a month; a larger frame requires a change request approved by the Client. Unused hours do not carry over and are not billed."
          : "The agreement runs and is billed monthly until either party terminates it with the stated notice. Usage above the cap requires a change request.",
      ),
      { size: 9, color: [0.4, 0.4, 0.5] },
    );
  }
  w.text(
    `${L("Estimat", "Estimate")}: ${c.estimate.effortDays ? `${formatNumber(c.estimate.effortDays, opts.locale)} ${L("dage", "days")}` : "–"} · ${L("Budget", "Budget")}: ${money(c.estimate.budgetMin)} – ${money(c.estimate.budgetMax)}${c.estimate.contingencyPct ? ` (${L("inkl.", "incl.")} ${c.estimate.contingencyPct} % ${L("buffer", "contingency")})` : ""}`,
  );
  w.text(tx.feeText(`${formatNumber(Number(opts.feeRate) * 100, opts.locale)} %`));
  w.text(L("Alle beløb er ekskl. moms. Timer/dage godkendes ugevis af Kunden, og fakturagrundlag godkendes af Kunden, før der faktureres.", "All amounts exclude VAT. Hours/days are approved weekly by the Client, and invoice bases are approved by the Client before invoicing."));

  w.heading(L("7. Afhængigheder, risici og antagelser", "7. Dependencies, risks and assumptions"));
  [...c.dependencies, ...c.risks].forEach((d) => w.text(`• ${d}`, { indent: 8 }));
  if (!c.dependencies.length && !c.risks.length) w.text("–");

  w.heading(L("8. Ansvar", "8. Responsibilities"));
  w.text(`${L("Kunden", "The Client")}: ${c.responsibilities.client}`);
  w.text(`${L("Konsulenterne", "The consultants")}: ${c.responsibilities.consultant}`);

  w.heading(L("9. Ændringer", "9. Changes"));
  w.text(c.changeRules);
  c.changes.forEach((ch) => w.text(`CR-${String(ch.number).padStart(3, "0")}: ${ch.title} – ${ch.description}`, { indent: 8 }));

  w.heading(L("10. Fortrolighed og rettigheder", "10. Confidentiality and rights"));
  w.text(c.confidentiality);
  w.text(c.intellectualProperty);

  w.heading(L("11. Referral", "11. Referral"));
  w.text(opts.referral ? tx.referralText(opts.referral.name, opts.referral.pct, opts.referral.months) : tx.noReferral);

  w.heading(L("12. Kompensationsform", "12. Compensation"));
  w.text(
    c.compensation.type === "CASH"
      ? L("Kontant.", "Cash.")
      : `${c.compensation.type === "HYBRID" ? L(`Hybrid: ${c.compensation.cashSharePct ?? "?"} % kontant.`, `Hybrid: ${c.compensation.cashSharePct ?? "?"} % cash.`) : L("Equity.", "Equity.")} ${c.compensation.equityTerms ?? ""}`,
  );
  if (c.compensation.type !== "CASH") w.text(tx.equityNote, { size: 9, color: [0.55, 0.2, 0.45] });

  w.heading(L("13. Godkendelse", "13. Approval"));
  if (opts.approvals.length === 0) w.text(L("Ikke godkendt endnu.", "Not approved yet."));
  opts.approvals.forEach((ap) =>
    w.text(
      `${ap.party === "CLIENT" ? L("Kunde", "Client") : L("Konsulent", "Consultant")}: ${ap.name} · ${ap.at.toISOString().replace("T", " ").slice(0, 19)} UTC · ${ap.method}${ap.ip ? ` · IP ${ap.ip}` : ""}`,
    ),
  );
  if (opts.contentHash) w.text(`SHA-256: ${opts.contentHash}`, { size: 8, color: [0.4, 0.4, 0.5] });
  w.gap(10);
  w.text(tx.disclaimer, { size: 8, color: [0.4, 0.4, 0.5] });

  return doc.save();
}
