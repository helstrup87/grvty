import Link from "next/link";
import { getTranslations, getLocale } from "next-intl/server";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { formatMoney } from "@/lib/money";
import { Badge, Card, Empty, PageHeader } from "@/components/ui";

export default async function ConsultantsPage({ searchParams }: { searchParams: Promise<{ q?: string; industry?: string; equity?: string }> }) {
  await requireUser();
  const t = await getTranslations("consultants");
  const tp = await getTranslations("profile");
  const locale = await getLocale();
  const { q, industry, equity } = await searchParams;
  const where: Prisma.ConsultantProfileWhereInput = {
    status: "APPROVED",
    visibility: "PUBLIC",
    user: { status: "APPROVED", deletedAt: null },
    ...(q
      ? {
          OR: [
            { headline: { contains: q, mode: "insensitive" } },
            { summary: { contains: q, mode: "insensitive" } },
            { capabilities: { has: q } },
            { user: { name: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
    ...(industry ? { industries: { has: industry } } : {}),
    ...(equity ? { compensation: "CASH_AND_EQUITY" } : {}),
  };
  const profiles = await db.consultantProfile.findMany({ where, include: { user: true }, take: 60, orderBy: { updatedAt: "desc" } });
  return (
    <div>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <form className="mb-6 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder={t("search")} className="input max-w-xs" />
        <input name="industry" defaultValue={industry} placeholder={t("industry")} className="input max-w-[200px]" />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="equity" defaultChecked={Boolean(equity)} /> {t("openToEquity")}</label>
        <button className="btn-secondary">{t("searchButton")}</button>
      </form>
      <p className="mb-4 text-xs text-ink-4">{t("note")}</p>
      {profiles.length === 0 ? (
        <Empty>{t("empty")}</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {profiles.map((p) => (
            <Card key={p.id}>
              <Link href={`/consultants/${p.userId}`} className="text-lg font-semibold text-ink hover:underline">{p.user.name}</Link>
              <p className="text-sm text-ink-3">{p.headline}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">{p.capabilities.slice(0, 6).map((c) => <Badge key={c} tone="violet">{c}</Badge>)}</div>
              <div className="mt-3 text-xs text-ink-4">
                {p.yearsExperience != null && `${p.yearsExperience} ${tp("years")}`} {p.industries.length > 0 && `· ${p.industries.slice(0, 3).join(", ")}`}{" "}
                {p.dayRate && `· ${formatMoney(p.dayRate, p.currency, locale)}/${tp("day")}`}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
