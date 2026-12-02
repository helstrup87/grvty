import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { canViewFinance, isTeamMember } from "@/lib/assignments";
import { renderBasisPdf } from "@/lib/basis-pdf";
import { basisInclude } from "@/components/basis-card";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user || user.status !== "APPROVED") return new NextResponse("Unauthorized", { status: 401 });
  const { id } = await params;
  const b = await db.invoiceBasis.findUnique({ where: { id }, include: { ...basisInclude, assignment: { include: { team: true, clientOrg: true } } } });
  if (!b) return new NextResponse("Not found", { status: 404 });
  if (!canViewFinance(user, b.assignment)) return new NextResponse("Forbidden", { status: 403 });
  const internal = user.isAdmin || isTeamMember(user, b.assignment) || b.assignment.originatorId === user.id;
  const pdf = await renderBasisPdf(b, user.locale, internal);
  return new NextResponse(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${b.reference}.pdf"`, "Cache-Control": "private, no-store" },
  });
}
