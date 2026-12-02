import Link from "next/link";
import { getTranslations, getLocale } from "next-intl/server";
import { db } from "@/lib/db";
import { Badge, Card } from "@/components/ui";
import { AssignmentStatusBadge } from "@/components/assignment-bits";

export default async function AdminAssignments() {
  const t = await getTranslations("adminPages");
  const locale = await getLocale();
  const [assignments, searches] = await Promise.all([
    db.assignment.findMany({
      include: { clientOrg: true, originator: true, _count: { select: { matches: true, team: true } } },
      orderBy: { updatedAt: "desc" },
      take: 200,
    }),
    // Metadata only – confidential criteria are not shown to admins here.
    db.confidentialSearch.findMany({ select: { id: true, status: true, createdAt: true, lastRunAt: true, _count: { select: { matches: true } } }, orderBy: { createdAt: "desc" } }),
  ]);
  return (
    <div className="space-y-6">
      <Card title={t("allAssignments")}>
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>{t("assignment")}</th>
                <th>{t("client")}</th>
                <th>{t("originator")}</th>
                <th>{t("matchesTeam")}</th>
                <th>{t("status")}</th>
                <th>{t("updated")}</th>
              </tr>
            </thead>
            <tbody>
              {assignments.map((a) => (
                <tr key={a.id}>
                  <td>
                    <Link href={`/assignments/${a.id}`} className="text-ink hover:underline">{a.title}</Link>
                    <div className="text-xs text-ink-4">{a.reference} {a.visibility === "CONFIDENTIAL" && <Badge tone="pink">conf.</Badge>}</div>
                  </td>
                  <td>{a.clientOrg?.name ?? a.clientContactEmail ?? "–"}</td>
                  <td>{a.originator?.name ?? "–"}</td>
                  <td>{a._count.matches} / {a._count.team}</td>
                  <td><AssignmentStatusBadge status={a.status} /></td>
                  <td className="text-xs">{a.updatedAt.toLocaleDateString(locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card title={t("searchesMeta")}>
        <p className="mb-3 text-xs text-ink-4">{t("searchesMetaHint")}</p>
        <ul className="text-sm">
          {searches.map((s) => (
            <li key={s.id} className="flex justify-between border-b border-line py-1.5">
              <span className="font-mono text-xs">{s.id.slice(-8)}</span>
              <span>{s._count.matches} matches · {s.status} · {s.lastRunAt?.toLocaleDateString(locale) ?? "–"}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
