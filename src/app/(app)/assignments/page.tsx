import Link from "next/link";
import { getTranslations, getLocale } from "next-intl/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { myAssignmentsWhere } from "@/lib/assignments";
import { Badge, Card, Empty, PageHeader } from "@/components/ui";
import { AssignmentStatusBadge } from "@/components/assignment-bits";

export default async function AssignmentsPage() {
  const user = await requireUser();
  const t = await getTranslations("assignments");
  const locale = await getLocale();
  const list = await db.assignment.findMany({
    where: myAssignmentsWhere(user),
    include: { clientOrg: true, team: { where: { status: { not: "REMOVED" } }, include: { user: true } } },
    orderBy: { updatedAt: "desc" },
  });
  const role = (a: (typeof list)[number]) => {
    if (a.clientOrgId && user.memberships.some((m) => m.organizationId === a.clientOrgId)) return t("roles.client");
    if (a.team.some((x) => x.userId === user.id)) return t("roles.team");
    if (a.originatorId === user.id) return t("roles.originator");
    return t("roles.creator");
  };
  return (
    <div>
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={<Link href="/assignments/new" className="btn-primary">{t("new")}</Link>}
      />
      {list.length === 0 ? (
        <Empty action={<Link href="/assignments/new" className="btn-primary">{t("new")}</Link>}>{t("empty")}</Empty>
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>{t("assignment")}</th>
                  <th>{t("client")}</th>
                  <th>{t("yourRole")}</th>
                  <th>{t("team")}</th>
                  <th>{t("statusLabel")}</th>
                  <th>{t("updated")}</th>
                </tr>
              </thead>
              <tbody>
                {list.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <Link href={`/assignments/${a.id}`} className="font-semibold text-ink hover:underline">{a.title}</Link>
                      <div className="text-xs text-ink-4">
                        {a.reference} {a.visibility === "CONFIDENTIAL" && <Badge tone="pink">{t("confidential")}</Badge>}
                      </div>
                    </td>
                    <td>{a.clientOrg?.name ?? a.clientContactName ?? "–"}</td>
                    <td>{role(a)}</td>
                    <td className="text-xs">{a.team.map((x) => x.user.name ?? x.user.email).join(", ") || "–"}</td>
                    <td><AssignmentStatusBadge status={a.status} /></td>
                    <td className="text-xs">{a.updatedAt.toLocaleDateString(locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
