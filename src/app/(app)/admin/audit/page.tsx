import { getTranslations, getLocale } from "next-intl/server";
import { db } from "@/lib/db";
import { Card } from "@/components/ui";

export default async function AdminAudit({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const t = await getTranslations("adminPages");
  const locale = await getLocale();
  const { q } = await searchParams;
  const logs = await db.auditLog.findMany({
    where: q ? { OR: [{ action: { contains: q } }, { entityId: q }, { actor: { email: { contains: q } } }] } : {},
    include: { actor: true },
    orderBy: { createdAt: "desc" },
    take: 300,
  });
  return (
    <Card title={t("auditTitle")}>
      <form className="mb-4 flex gap-2">
        <input name="q" defaultValue={q} placeholder={t("auditSearch")} className="input max-w-sm" />
        <button className="btn-secondary">{t("search")}</button>
      </form>
      <div className="overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>{t("time")}</th>
              <th>{t("actor")}</th>
              <th>{t("action")}</th>
              <th>{t("entity")}</th>
              <th>IP</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="whitespace-nowrap text-xs">{l.createdAt.toLocaleString(locale)}</td>
                <td className="text-xs">{l.actor?.email ?? "system"}</td>
                <td className="font-mono text-xs">{l.action}</td>
                <td className="text-xs">{l.entityType} <span className="text-ink-4">{l.entityId?.slice(-8)}</span></td>
                <td className="text-xs text-ink-4">{l.ip ?? "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
