import Link from "next/link";
import { getTranslations, getLocale } from "next-intl/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { Badge, Card, Empty, PageHeader } from "@/components/ui";

export default async function SearchesPage() {
  const user = await requireUser();
  const t = await getTranslations("searches");
  const locale = await getLocale();
  const searches = await db.confidentialSearch.findMany({
    where: { ownerId: user.id },
    include: { _count: { select: { matches: true } } },
    orderBy: { createdAt: "desc" },
  });
  return (
    <div>
      <PageHeader title={t("title")} subtitle={t("subtitle")} actions={<Link href="/searches/new" className="btn-primary">{t("new")}</Link>} />
      {searches.length === 0 ? (
        <Empty action={<Link href="/searches/new" className="btn-primary">{t("new")}</Link>}>{t("empty")}</Empty>
      ) : (
        <Card>
          <ul className="divide-y divide-line">
            {searches.map((s) => (
              <li key={s.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <Link href={`/searches/${s.id}`} className="font-semibold text-ink hover:underline">{s.title}</Link>
                  <div className="text-xs text-ink-4">{t("matchCount", { count: s._count.matches })} · {t("lastRun")}: {s.lastRunAt?.toLocaleString(locale) ?? "–"}</div>
                </div>
                <Badge tone={s.status === "ACTIVE" ? "green" : "neutral"}>{t(`status.${s.status}`)}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
