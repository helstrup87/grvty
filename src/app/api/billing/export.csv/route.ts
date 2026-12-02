import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { basisCsv } from "@/lib/invoicing";
import { audit } from "@/lib/audit";

/** CSV export of invoice bases – all for admins, own organisations for finance/owner roles. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.status !== "APPROVED") return new NextResponse("Unauthorized", { status: 401 });
  const financeOrgIds = user.memberships.filter((m) => m.roles.some((r) => r === "FINANCE" || r === "OWNER")).map((m) => m.organizationId);
  if (!user.isAdmin && financeOrgIds.length === 0) return new NextResponse("Forbidden", { status: 403 });
  const bases = await db.invoiceBasis.findMany({
    where: user.isAdmin ? {} : { assignment: { clientOrgId: { in: financeOrgIds } } },
    include: { assignment: { include: { clientOrg: true } } },
    orderBy: { createdAt: "asc" },
  });
  await audit(user.id, "billing.exported", "InvoiceBasis", null, { count: bases.length });
  const csv = basisCsv(
    bases.map((b) => ({
      reference: b.reference,
      assignment: `${b.assignment.reference} ${b.assignment.title}`,
      client: b.assignment.clientOrg?.name ?? "",
      period: b.periodStart ? `${b.periodStart.toISOString().slice(0, 10)}..${b.periodEnd?.toISOString().slice(0, 10)}` : "milestone",
      status: b.status,
      currency: b.currency,
      consultantAmount: b.consultantAmount.toFixed(2),
      feeAmount: b.feeAmount.toFixed(2),
      clientTotal: b.clientTotal.toFixed(2),
      referralAmount: b.referralAmount.toFixed(2),
    })),
  );
  return new NextResponse("﻿" + csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="grvty-invoice-bases.csv"` },
  });
}
