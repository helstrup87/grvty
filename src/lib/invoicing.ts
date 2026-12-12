/**
 * Invoice basis orchestration (pilot = registration only).
 * Approved time / accepted milestones → invoice basis → client approval → ledger + payouts.
 * Invoicing and payouts happen manually in the accounting system; admins record status.
 */
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { calculateBilling, type BillingInputLine } from "./billing";
import { nextReference } from "./settings";
import { dec } from "./money";
import { payoutTargets, teamTermsOf } from "./team-model";

async function referralTerms(assignmentId: string) {
  const versions = await db.sowVersion.findMany({
    where: { sow: { assignmentId }, lockedAt: { not: null } },
    orderBy: { number: "asc" },
  });
  const first = versions[0];
  const current = versions.filter((v) => v.status === "APPROVED").at(-1);
  if (!first || !current || !current.referrerId || !current.referralPct || !current.referralMonths) return null;
  return { referrerId: current.referrerId, pct: current.referralPct, months: current.referralMonths, startsAt: first.lockedAt! };
}

/** Ledende sælger fra den godkendte SoW: bruger, teammedlem og selskab, der modtager hele udbetalingen. */
async function leadOf(assignmentId: string) {
  const approved = await db.sowVersion.findFirst({ where: { sow: { assignmentId }, status: "APPROVED" }, select: { content: true } });
  const terms = teamTermsOf(approved?.content);
  if (terms.model !== "LEAD" || !terms.leadUserId) return null;
  const tm = await db.teamMember.findUnique({ where: { assignmentId_userId: { assignmentId, userId: terms.leadUserId } }, include: { user: true } });
  return tm ? { userId: tm.userId, orgId: tm.supplierOrgId, teamMember: tm } : null;
}

async function createBasis(opts: {
  assignmentId: string;
  lines: BillingInputLine[];
  periodStart: Date | null;
  periodEnd: Date;
  milestoneId?: string;
  timeEntryIds?: string[];
}) {
  const a = await db.assignment.findUniqueOrThrow({ where: { id: opts.assignmentId } });
  const approved = await db.sowVersion.findFirst({ where: { sow: { assignmentId: a.id }, status: "APPROVED" } });
  const feeRate = approved?.feeRate ?? a.feeRate;
  const referral = await referralTerms(a.id);
  const lead = await leadOf(a.id);
  const r = calculateBilling({
    lines: opts.lines,
    feeRate,
    compensation: a.compensationType,
    cashSharePct: a.cashSharePct,
    referral,
    periodEnd: opts.periodEnd,
  });
  const basis = await db.invoiceBasis.create({
    data: {
      reference: await nextReference("FG"),
      assignmentId: a.id,
      periodStart: opts.periodStart,
      periodEnd: opts.periodEnd,
      milestoneId: opts.milestoneId ?? null,
      currency: a.currency,
      leadUserId: lead?.userId ?? null,
      leadOrgId: lead?.orgId ?? null,
      status: "PENDING_CLIENT_APPROVAL",
      consultantAmount: r.consultantAmount,
      feeRate,
      feeAmount: r.feeAmount,
      clientTotal: r.clientTotal,
      referralAmount: r.referralAmount,
      equityNote: r.nonCashValue.gt(0)
        ? `Non-cash (equity) value recorded: ${r.nonCashValue.toFixed(2)} ${a.currency}${a.equityTerms ? ` – ${a.equityTerms}` : ""}`
        : null,
      lines: {
        create: r.lines.map((l) => ({
          teamMemberId: l.teamMemberId,
          description: l.description,
          quantity: l.quantity,
          unit: l.unit,
          rate: l.rate,
          amount: l.amount,
          referralAmount: l.referralAmount,
          netToConsultant: l.netToConsultant,
        })),
      },
    },
  });
  if (opts.timeEntryIds?.length) {
    await db.timeEntry.updateMany({ where: { id: { in: opts.timeEntryIds } }, data: { invoiceBasisId: basis.id } });
  }
  if (opts.milestoneId) await db.milestone.update({ where: { id: opts.milestoneId }, data: { status: "BILLED" } });
  return basis;
}

/** Monthly basis from approved, not yet billed time entries up to periodEnd. */
export async function createMonthlyBasis(assignmentId: string, periodStart: Date, periodEnd: Date) {
  const entries = await db.timeEntry.findMany({
    where: { assignmentId, status: "APPROVED", invoiceBasisId: null, date: { lte: periodEnd } },
    include: { teamMember: { include: { user: true } } },
  });
  if (entries.length === 0) return null;
  const byMember = new Map<string, typeof entries>();
  for (const e of entries) byMember.set(e.teamMemberId, [...(byMember.get(e.teamMemberId) ?? []), e]);
  const lines: BillingInputLine[] = [...byMember.values()].map((list) => {
    const tm = list[0].teamMember;
    const quantity = list.reduce((s, e) => s.add(e.quantity), dec(0));
    return {
      teamMemberId: tm.id,
      userId: tm.userId,
      description: `${tm.user.name ?? tm.user.email}${tm.roleTitle ? ` – ${tm.roleTitle}` : ""}`,
      quantity,
      rate: tm.rate,
      unit: tm.rateUnit,
    };
  });
  return createBasis({ assignmentId, lines, periodStart, periodEnd, timeEntryIds: entries.map((e) => e.id) });
}

/** Basis for an accepted fixed-price milestone, attributed to the lead seller (or the first accepted seller). */
export async function createMilestoneBasis(milestoneId: string) {
  const m = await db.milestone.findUniqueOrThrow({
    where: { id: milestoneId },
    include: { assignment: { include: { team: { where: { status: "ACCEPTED" }, include: { user: true }, orderBy: { createdAt: "asc" } } } } },
  });
  const lead = (await leadOf(m.assignmentId))?.teamMember ?? m.assignment.team[0];
  if (!lead || m.status !== "ACCEPTED") return null;
  return createBasis({
    assignmentId: m.assignmentId,
    lines: [{ teamMemberId: lead.id, userId: lead.userId, description: m.title, quantity: 1, rate: m.amount, unit: "FIXED" }],
    periodStart: null,
    periodEnd: m.acceptedAt ?? new Date(),
    milestoneId,
  });
}

/** After client approval: write ledger entries and pending payouts. */
export async function onBasisApproved(basisId: string) {
  const b = await db.invoiceBasis.findUniqueOrThrow({
    where: { id: basisId },
    include: { lines: { include: { teamMember: true } } },
  });
  const referral = await referralTerms(b.assignmentId);
  const ledger: Prisma.LedgerEntryCreateManyInput[] = [
    { invoiceBasisId: b.id, account: "CLIENT_RECEIVABLE", amount: b.clientTotal, currency: b.currency, memo: "Client total excl. VAT" },
    { invoiceBasisId: b.id, account: "PLATFORM_FEE", amount: b.feeAmount.neg(), currency: b.currency, memo: "Grvty fee" },
  ];
  const payouts: Prisma.PayoutCreateManyInput[] = [];
  // Ledende sælger: hele sælgerbeløbet skyldes og udbetales til den ledende sælgers selskab. Linjerne er dokumentation.
  const lead = b.leadUserId ? { userId: b.leadUserId, orgId: b.leadOrgId } : null;
  const targets = payoutTargets(
    b.lines.filter((l) => l.teamMember).map((l) => ({ userId: l.teamMember!.userId, orgId: l.teamMember!.supplierOrgId, amount: l.netToConsultant })),
    lead,
  );
  for (const p of targets) {
    ledger.push({
      invoiceBasisId: b.id,
      account: "CONSULTANT_PAYABLE",
      amount: p.amount.neg(),
      currency: b.currency,
      userId: p.userId,
      memo: lead ? "Lead seller – whole team" : (b.lines.find((l) => l.teamMember?.userId === p.userId)?.description ?? "Seller"),
    });
    payouts.push({ invoiceBasisId: b.id, kind: "CONSULTANT", recipientUserId: p.userId, recipientOrgId: p.orgId, amount: p.amount, currency: b.currency });
  }
  if (b.referralAmount.gt(0) && referral) {
    ledger.push({ invoiceBasisId: b.id, account: "REFERRAL_PAYABLE", amount: b.referralAmount.neg(), currency: b.currency, userId: referral.referrerId, memo: "Referral reward" });
    const referrerOrg = await db.membership.findFirst({ where: { userId: referral.referrerId, organization: { type: "SUPPLIER" } } });
    payouts.push({
      invoiceBasisId: b.id,
      kind: "REFERRAL",
      recipientUserId: referral.referrerId,
      recipientOrgId: referrerOrg?.organizationId ?? null,
      amount: b.referralAmount,
      currency: b.currency,
    });
  }
  await db.$transaction([db.ledgerEntry.createMany({ data: ledger }), db.payout.createMany({ data: payouts })]);
}

export function basisCsv(rows: {
  reference: string;
  assignment: string;
  client: string;
  period: string;
  status: string;
  currency: string;
  consultantAmount: string;
  feeAmount: string;
  clientTotal: string;
  referralAmount: string;
}[]) {
  const header = ["reference", "assignment", "client", "period", "status", "currency", "consultant_amount", "grvty_fee", "client_total_excl_vat", "referral_amount"];
  const esc = (v: string) => (/[",;\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return [header.join(";"), ...rows.map((r) => [r.reference, r.assignment, r.client, r.period, r.status, r.currency, r.consultantAmount, r.feeAmount, r.clientTotal, r.referralAmount].map(esc).join(";"))].join("\n");
}
