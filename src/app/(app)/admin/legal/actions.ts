"use server";
import { redirect } from "next/navigation";
import type { LegalDocumentKind } from "@prisma/client";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { audit } from "@/lib/audit";

export async function saveLegalVersion(formData: FormData) {
  const admin = await requireAdmin();
  const kind = String(formData.get("kind")) as LegalDocumentKind;
  const locale = String(formData.get("locale")) === "en" ? "en" : "da";
  const latest = await db.legalDocument.findFirst({ where: { kind, locale }, orderBy: { version: "desc" } });
  const publish = formData.get("publish") === "on";
  const doc = await db.legalDocument.create({
    data: {
      kind,
      locale,
      version: (latest?.version ?? 0) + 1,
      title: String(formData.get("title") ?? latest?.title ?? kind),
      content: String(formData.get("content") ?? ""),
      isDraft: formData.get("isDraft") === "on",
      publishedAt: publish ? new Date() : null,
    },
  });
  await audit(admin.id, "legal.version_created", "LegalDocument", doc.id, { kind, locale, version: doc.version, publish });
  redirect(`/admin/legal?kind=${kind}&locale=${locale}&saved=1`);
}
