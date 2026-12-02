import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { canViewFinance, loadAssignment } from "@/lib/assignments";
import { Badge } from "@/components/ui";
import { TabNav } from "@/components/tab-nav";
import { AssignmentStatusBadge } from "@/components/assignment-bits";

export default async function AssignmentLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const { a, access } = await loadAssignment(id, user);
  const t = await getTranslations("assignments");
  const hiddenClient = access !== "participant" && a.visibility === "CONFIDENTIAL";
  const base = `/assignments/${id}`;
  const pendingSow = a.sow?.versions.some((v) => v.status === "PENDING_APPROVAL") ? 1 : 0;
  const matchCount = access === "participant" ? await db.match.count({ where: { assignmentId: id, status: { in: ["CONSULTANT_INTERESTED", "MUTUAL"] } } }) : 0;
  const finance = access === "participant" && canViewFinance(user, a);
  const items = [
    { href: base, label: t("tabs.overview") },
    { href: `${base}/scoping`, label: t("tabs.scoping") },
    { href: `${base}/matches`, label: t("tabs.matches"), badge: matchCount },
    { href: `${base}/team`, label: t("tabs.team") },
    { href: `${base}/sow`, label: t("tabs.sow"), badge: pendingSow },
    { href: `${base}/changes`, label: t("tabs.changes") },
    ...(a.status === "ACTIVE" || a.status === "COMPLETED"
      ? [
          { href: `${base}/time`, label: t("tabs.time") },
          ...(finance ? [{ href: `${base}/billing`, label: t("tabs.billing") }] : []),
        ]
      : []),
    { href: `${base}/messages`, label: t("tabs.messages") },
    ...(a.status === "COMPLETED" ? [{ href: `${base}/feedback`, label: t("tabs.feedback") }] : []),
  ];
  return (
    <div>
      <div className="mb-6">
        <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-ink-3">
          <span className="font-mono">{a.reference}</span>
          <AssignmentStatusBadge status={a.status} />
          {a.visibility === "CONFIDENTIAL" && <Badge tone="pink">{t("confidential")}</Badge>}
          {a.compensationType !== "CASH" && <Badge tone="amber">{t(`compensation.${a.compensationType}`)}</Badge>}
        </div>
        <h1 className="text-3xl font-bold">{a.title}</h1>
        <p className="mt-1 text-sm text-ink-3">
          {hiddenClient ? t("confidentialClient") : (a.clientOrg?.name ?? a.clientContactName ?? t("noClientYet"))}
          {a.originator && !hiddenClient && ` · ${t("originatedBy", { name: a.originator.name ?? a.originator.email })}`}
        </p>
      </div>
      {access === "participant" && <TabNav base={base} items={items} />}
      {children}
    </div>
  );
}
