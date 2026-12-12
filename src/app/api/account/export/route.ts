import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { audit } from "@/lib/audit";

/** GDPR data export (right of access / portability) as JSON. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const data = await db.user.findUnique({
    where: { id: user.id },
    select: {
      id: true, name: true, email: true, locale: true, accountType: true, status: true, createdAt: true, applicationMessage: true,
      memberships: { select: { roles: true, organization: { select: { name: true, cvr: true, type: true } } } },
      profile: { include: { certifications: true, experiences: true } },
      files: { select: { filename: true, mimeType: true, size: true, purpose: true, createdAt: true } },
      aiConversations: { select: { kind: true, messages: true, result: true, createdAt: true } },
      matches: { select: { assignmentId: true, searchId: true, status: true, score: true, rationale: true, createdAt: true } },
      teamMemberships: { select: { assignmentId: true, roleTitle: true, rate: true, rateUnit: true, status: true } },
      messages: { select: { threadId: true, body: true, createdAt: true } },
      sowApprovals: { select: { versionId: true, party: true, method: true, createdAt: true, ip: true } },
      feedbackReceived: { select: { rating: true, comment: true, createdAt: true } },
      feedbackGiven: { select: { rating: true, comment: true, createdAt: true } },
      payouts: { select: { kind: true, amount: true, currency: true, status: true, createdAt: true } },
      legalAcceptances: { select: { acceptedAt: true, document: { select: { kind: true, version: true, locale: true } } } },
      notifications: { select: { type: true, title: true, createdAt: true } },
    },
  });
  await audit(user.id, "account.exported", "User", user.id);
  return new NextResponse(JSON.stringify({ exportedAt: new Date().toISOString(), data }, null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="grvty-data-${user.id}.json"` },
  });
}
