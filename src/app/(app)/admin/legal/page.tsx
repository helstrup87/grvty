import Link from "next/link";
import { getTranslations, getLocale } from "next-intl/server";
import type { LegalDocumentKind } from "@prisma/client";
import { db } from "@/lib/db";
import { Badge, Card, Notice } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { saveLegalVersion } from "./actions";

const KINDS: LegalDocumentKind[] = ["TERMS", "PRIVACY", "DPA", "SOW_TEMPLATE", "NDA", "COOKIES"];

export default async function AdminLegal({ searchParams }: { searchParams: Promise<{ kind?: string; locale?: string; saved?: string }> }) {
  const t = await getTranslations("adminPages");
  const ui = await getLocale();
  const sp = await searchParams;
  const kind = (KINDS.includes(sp.kind as LegalDocumentKind) ? sp.kind : "TERMS") as LegalDocumentKind;
  const locale = sp.locale === "en" ? "en" : "da";
  const versions = await db.legalDocument.findMany({
    where: { kind, locale },
    include: { _count: { select: { acceptances: true } } },
    orderBy: { version: "desc" },
  });
  const latest = versions[0];
  return (
    <div className="space-y-6">
      {sp.saved && <Notice tone="cyan">{t("legalSaved")}</Notice>}
      <Notice tone="amber">{t("legalNote")}</Notice>
      <div className="flex flex-wrap gap-2">
        {KINDS.map((k) => (
          <Link key={k} href={`/admin/legal?kind=${k}&locale=${locale}`} className={k === kind ? "btn-primary px-3 py-1.5 text-xs" : "btn-secondary px-3 py-1.5 text-xs"}>{k}</Link>
        ))}
        <span className="mx-2 border-l border-line" />
        {(["da", "en"] as const).map((l) => (
          <Link key={l} href={`/admin/legal?kind=${kind}&locale=${l}`} className={l === locale ? "btn-primary px-3 py-1.5 text-xs" : "btn-secondary px-3 py-1.5 text-xs"}>{l.toUpperCase()}</Link>
        ))}
      </div>
      <Card title={t("versions")}>
        <ul className="text-sm">
          {versions.map((v) => (
            <li key={v.id} className="flex justify-between border-b border-line py-1.5">
              <span>v{v.version} · {v.title} {v.isDraft && <Badge tone="pink">{t("draftBadge")}</Badge>}</span>
              <span className="text-xs text-ink-4">
                {v.publishedAt ? `${t("published")} ${v.publishedAt.toLocaleDateString(ui)}` : t("unpublished")} · {t("acceptances", { count: v._count.acceptances })}
              </span>
            </li>
          ))}
        </ul>
      </Card>
      <Card title={t("newVersion")}>
        <form action={saveLegalVersion} className="space-y-3">
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="locale" value={locale} />
          <div>
            <span className="label">{t("docTitle")}</span>
            <input name="title" defaultValue={latest?.title ?? kind} className="input" />
          </div>
          <div>
            <span className="label">{t("content")} (Markdown)</span>
            <textarea name="content" rows={22} defaultValue={latest?.content ?? ""} className="input font-mono text-xs" />
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isDraft" defaultChecked={latest?.isDraft ?? true} /> {t("markDraft")}</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="publish" defaultChecked /> {t("publishNow")}</label>
          <SubmitButton>{t("saveVersion")}</SubmitButton>
        </form>
      </Card>
    </div>
  );
}
