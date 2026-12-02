import Link from "next/link";
import { getTranslations, getLocale } from "next-intl/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { formatMoney } from "@/lib/money";
import { Badge, Card, Empty, PageHeader } from "@/components/ui";

export default async function OpportunitiesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireUser();
  const t = await getTranslations("opportunities");
  const ta = await getTranslations("assignments");
  const locale = await getLocale();
  const { q } = await searchParams;
  const list = await db.assignment.findMany({
    where: {
      status: "OPEN",
      visibility: "OPEN",
      createdById: { not: user.id },
      ...(q
        ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { description: { contains: q, mode: "insensitive" } }, { capabilities: { has: q } }] }
        : {}),
    },
    include: { clientOrg: true, matches: { where: { consultantUserId: user.id } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return (
    <div>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <form className="mb-6 flex gap-2">
        <input name="q" defaultValue={q} placeholder={t("search")} className="input max-w-sm" />
        <button className="btn-secondary">{t("searchButton")}</button>
      </form>
      {list.length === 0 ? (
        <Empty>{t("empty")}</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {list.map((a) => (
            <Card key={a.id}>
              <div className="flex items-start justify-between gap-3">
                <Link href={`/assignments/${a.id}`} className="text-lg font-semibold text-ink hover:underline">{a.title}</Link>
                {a.matches[0] && <Badge tone="green">{t("interestSent")}</Badge>}
              </div>
              <p className="mt-1 text-xs text-ink-4">{a.clientOrg?.name ?? a.clientContactName ?? "–"} · {a.reference}</p>
              {a.expectedOutcome && <p className="mt-3 line-clamp-3 text-sm text-ink-3">{a.expectedOutcome}</p>}
              <div className="mt-3 flex flex-wrap gap-1.5">{a.capabilities.slice(0, 6).map((c) => <Badge key={c} tone="violet">{c}</Badge>)}</div>
              <div className="mt-3 text-xs text-ink-3">
                {a.durationWeeks ? `${a.durationWeeks} ${ta("weeks")}` : ""} {a.location ? `· ${a.location}` : ""}{" "}
                {a.budgetMax ? `· ${formatMoney(a.budgetMin ?? 0, a.currency, locale)}–${formatMoney(a.budgetMax, a.currency, locale)}` : ""}{" "}
                {a.compensationType !== "CASH" && <Badge tone="amber">{ta(`compensation.${a.compensationType}`)}</Badge>}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
