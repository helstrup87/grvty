import type { LegalDocumentKind } from "@prisma/client";
import { db } from "./db";
import { clientIp } from "./audit";

export async function currentLegal(kind: LegalDocumentKind, locale: string) {
  return (
    (await db.legalDocument.findFirst({
      where: { kind, locale, publishedAt: { not: null } },
      orderBy: { version: "desc" },
    })) ??
    (await db.legalDocument.findFirst({ where: { kind, publishedAt: { not: null } }, orderBy: { version: "desc" } }))
  );
}

/** Records that the user accepted the current version of the given documents. */
export async function acceptLegal(userId: string, kinds: LegalDocumentKind[], locale: string) {
  const ip = await clientIp();
  for (const kind of kinds) {
    const doc = await currentLegal(kind, locale);
    if (!doc) continue;
    await db.legalAcceptance.upsert({
      where: { userId_documentId: { userId, documentId: doc.id } },
      update: {},
      create: { userId, documentId: doc.id, ip },
    });
  }
}
