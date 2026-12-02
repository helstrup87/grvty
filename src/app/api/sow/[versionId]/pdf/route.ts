import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { isParticipant } from "@/lib/assignments";
import { renderSowPdf, type SowContent } from "@/lib/sow";

export async function GET(_req: Request, { params }: { params: Promise<{ versionId: string }> }) {
  const user = await getCurrentUser();
  if (!user || user.status !== "APPROVED") return new NextResponse("Unauthorized", { status: 401 });
  const { versionId } = await params;
  const v = await db.sowVersion.findUnique({
    where: { id: versionId },
    include: { approvals: { include: { user: true }, orderBy: { createdAt: "asc" } }, sow: { include: { assignment: { include: { team: true } } } } },
  });
  if (!v) return new NextResponse("Not found", { status: 404 });
  if (!isParticipant(user, v.sow.assignment)) return new NextResponse("Forbidden", { status: 403 });
  const referrer = v.referrerId ? await db.user.findUnique({ where: { id: v.referrerId } }) : null;
  const pdf = await renderSowPdf({
    content: v.content as unknown as SowContent,
    version: v.number,
    status: v.status,
    locale: v.locale,
    pricingModel: v.pricingModel,
    billingCycle: v.billingCycle,
    currency: v.currency,
    feeRate: v.feeRate.toString(),
    referral:
      v.referrerId && v.referralPct && v.referralMonths
        ? { name: referrer?.name ?? referrer?.email ?? "", pct: v.referralPct.toString(), months: v.referralMonths }
        : null,
    contentHash: v.contentHash,
    approvals: v.approvals.map((a) => ({ name: a.user.name ?? a.user.email, party: a.party, at: a.createdAt, method: a.method, ip: a.ip })),
  });
  const name = `SoW-${v.sow.assignment.reference}-v${v.number}.pdf`;
  return new NextResponse(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${name}"`, "Cache-Control": "private, no-store" },
  });
}
