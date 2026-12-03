"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { hasOrgRole, requireAdmin, requireUser } from "@/lib/session";
import { assignmentAudience, canApproveForClient, canManage, loadAssignment } from "@/lib/assignments";
import { createMonthlyBasis, onBasisApproved } from "@/lib/invoicing";
import { monthRange } from "@/lib/billing";
import { audit } from "@/lib/audit";
import { decideBasisCore } from "@/lib/approvals";
import { notify, platformAdmins } from "@/lib/notify";
import { dec } from "@/lib/money";

function s(formData: FormData, k: string) {
  return String(formData.get(k) ?? "").trim();
}

export async function generateBasis(formData: FormData) {
  const user = await requireUser();
  const assignmentId = s(formData, "assignmentId");
  const { a } = await loadAssignment(assignmentId, user);
  const allowed = user.isAdmin || canManage(user, a) || canApproveForClient(user, a) || (a.clientOrgId && hasOrgRole(user, a.clientOrgId, "FINANCE"));
  if (!allowed) redirect(`/assignments/${assignmentId}/billing?error=forbidden`);
  const [y, m] = s(formData, "month").split("-").map(Number);
  if (!y || !m) redirect(`/assignments/${assignmentId}/billing?error=month`);
  const { start, end } = monthRange(y, m);
  const basis = await createMonthlyBasis(assignmentId, start, end);
  if (!basis) redirect(`/assignments/${assignmentId}/billing?error=empty`);
  await audit(user.id, "basis.created", "InvoiceBasis", basis.id);
  const approvers = a.clientOrgId
    ? (await db.membership.findMany({ where: { organizationId: a.clientOrgId, roles: { hasSome: ["APPROVER", "OWNER"] } } })).map((x) => x.userId)
    : [];
  await notify(approvers, "basis.pending", {
    da: { title: `Fakturagrundlag til godkendelse: ${basis.reference}`, body: `${a.reference} · ${a.title}` },
    en: { title: `Invoice basis for approval: ${basis.reference}`, body: `${a.reference} · ${a.title}` },
  }, `/assignments/${assignmentId}/billing`);
  redirect(`/assignments/${assignmentId}/billing?created=1`);
}

export async function decideBasis(formData: FormData) {
  const user = await requireUser();
  const basisId = s(formData, "basisId");
  const b = await db.invoiceBasis.findUniqueOrThrow({ where: { id: basisId } });
  const ok = await decideBasisCore(user, basisId, s(formData, "decision") === "APPROVE", s(formData, "reason"));
  redirect(`/assignments/${b.assignmentId}/billing${ok ? "" : "?error=forbidden"}`);
}

// ── Admin: record manual invoicing, payments and payouts ────

export async function markInvoiced(formData: FormData) {
  const admin = await requireAdmin();
  const b = await db.invoiceBasis.findUniqueOrThrow({ where: { id: s(formData, "basisId") } });
  if (b.status !== "APPROVED") redirect("/admin/billing?error=state");
  const due = s(formData, "dueAt");
  await db.$transaction([
    db.invoice.create({
      data: { invoiceBasisId: b.id, system: "MANUAL", externalRef: s(formData, "externalRef") || null, dueAt: due ? new Date(due) : null },
    }),
    db.invoiceBasis.update({ where: { id: b.id }, data: { status: "INVOICED" } }),
  ]);
  await audit(admin.id, "basis.invoiced", "InvoiceBasis", b.id, { ref: s(formData, "externalRef") });
  redirect("/admin/billing");
}

export async function markPaid(formData: FormData) {
  const admin = await requireAdmin();
  const b = await db.invoiceBasis.findUniqueOrThrow({ where: { id: s(formData, "basisId") }, include: { invoice: true } });
  if (b.status !== "INVOICED" || !b.invoice) redirect("/admin/billing?error=state");
  const amount = s(formData, "amount") ? dec(s(formData, "amount").replace(",", ".")) : b.clientTotal;
  const received = s(formData, "receivedAt");
  await db.$transaction([
    db.payment.create({
      data: { invoiceId: b.invoice.id, amount, currency: b.currency, receivedAt: received ? new Date(received) : new Date(), externalRef: s(formData, "externalRef") || null },
    }),
    db.invoice.update({ where: { id: b.invoice.id }, data: { status: "PAID" } }),
    db.invoiceBasis.update({ where: { id: b.id }, data: { status: "PAID" } }),
  ]);
  await audit(admin.id, "basis.paid", "InvoiceBasis", b.id, { amount: amount.toFixed(2) });
  redirect("/admin/billing");
}

export async function markPayoutPaid(formData: FormData) {
  const admin = await requireAdmin();
  const p = await db.payout.update({
    where: { id: s(formData, "payoutId") },
    data: { status: "PAID", paidAt: new Date(), externalRef: s(formData, "externalRef") || null },
  });
  const remaining = await db.payout.count({ where: { invoiceBasisId: p.invoiceBasisId, status: "PENDING" } });
  const basis = await db.invoiceBasis.findUniqueOrThrow({ where: { id: p.invoiceBasisId } });
  if (remaining === 0 && basis.status === "PAID") await db.invoiceBasis.update({ where: { id: basis.id }, data: { status: "SETTLED" } });
  await audit(admin.id, "payout.paid", "Payout", p.id);
  await notify(p.recipientUserId, "payout.paid", {
    da: { title: `Udbetaling registreret: ${basis.reference}`, body: `${p.amount.toFixed(2)} ${p.currency}` },
    en: { title: `Payout recorded: ${basis.reference}`, body: `${p.amount.toFixed(2)} ${p.currency}` },
  }, "/billing");
  redirect("/admin/billing");
}
