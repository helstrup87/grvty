import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import type { LegalDocumentKind } from "@prisma/client";
import { currentLegal } from "@/lib/legal";
import { Logo, Notice } from "@/components/ui";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { Markdown } from "@/components/markdown";

const KINDS: LegalDocumentKind[] = ["TERMS", "PRIVACY", "DPA", "SOW_TEMPLATE", "NDA", "COOKIES"];

export default async function LegalPage({ params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  if (!KINDS.includes(kind as LegalDocumentKind)) notFound();
  const locale = await getLocale();
  const doc = await currentLegal(kind as LegalDocumentKind, locale);
  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <div className="mb-8 flex items-center justify-between">
        <Link href="/"><Logo /></Link>
        <LocaleSwitcher />
      </div>
      {!doc ? (
        <Notice tone="amber">{locale === "en" ? "This document has not been published yet." : "Dokumentet er ikke offentliggjort endnu."}</Notice>
      ) : (
        <article className="card">
          {doc.isDraft && (
            <div className="mb-6">
              <Notice tone="pink">{locale === "en" ? "DRAFT – must be reviewed by a lawyer before use." : "UDKAST – skal gennemgås af advokat før brug."}</Notice>
            </div>
          )}
          <div className="mb-4 text-xs text-ink-4">
            {doc.title} · {locale === "en" ? "version" : "version"} {doc.version} · {doc.publishedAt?.toLocaleDateString(locale)}
          </div>
          <Markdown content={doc.content} />
        </article>
      )}
    </main>
  );
}
