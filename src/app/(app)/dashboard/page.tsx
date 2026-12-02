import Link from "next/link";
import { getTranslations, getFormatter } from "next-intl/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { Card, Empty, Notice, PageHeader, Stat } from "@/components/ui";

export default async function Dashboard() {
  const user = await requireUser();
  const t = await getTranslations("dashboard");
  const format = await getFormatter();
  const clientOrgIds = user.memberships.filter((m) => m.organization.type === "CLIENT").map((m) => m.organizationId);
  const approverOrgIds = user.memberships
    .filter((m) => m.organization.type === "CLIENT" && m.roles.some((r) => r === "APPROVER" || r === "OWNER"))
    .map((m) => m.organizationId);

  const [profile, activeAssignments, openMatches, pendingTime, pendingBasis, notifications, pendingMembers] = await Promise.all([
    db.consultantProfile.findUnique({ where: { userId: user.id } }),
    db.assignment.count({
      where: {
        status: "ACTIVE",
        OR: [
          { clientOrgId: { in: clientOrgIds } },
          { team: { some: { userId: user.id, status: "ACCEPTED" } } },
          { originatorId: user.id },
        ],
      },
    }),
    db.match.count({
      where: {
        status: { in: ["SUGGESTED", "CLIENT_INTERESTED", "CONSULTANT_INTERESTED"] },
        OR: [
          { consultantUserId: user.id },
          { assignment: { clientOrgId: { in: clientOrgIds } } },
          { search: { ownerId: user.id } },
        ],
      },
    }),
    db.timeEntry.count({ where: { status: "SUBMITTED", assignment: { clientOrgId: { in: approverOrgIds } } } }),
    db.invoiceBasis.count({ where: { status: "PENDING_CLIENT_APPROVAL", assignment: { clientOrgId: { in: approverOrgIds } } } }),
    db.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 6 }),
    user.isAdmin ? db.user.count({ where: { status: { in: ["PENDING", "INVITED"] }, applicationMessage: { not: null } } }) : 0,
  ]);

  return (
    <div>
      <PageHeader
        eyebrow={t("title")}
        title={t("hello", { name: user.name?.split(" ")[0] ?? user.email.split("@")[0] })}
        actions={
          <Link href="/assignments/new" className="btn-primary">
            {t("newAssignment")}
          </Link>
        }
      />
      {user.accountType === "CONSULTANT" && profile?.status !== "APPROVED" && (
        <div className="mb-6">
          <Notice>
            {t("profileIncomplete")}{" "}
            <Link href="/onboarding" className="font-semibold underline">
              {t("completeProfile")}
            </Link>
          </Notice>
        </div>
      )}
      {user.isAdmin && pendingMembers > 0 && (
        <div className="mb-6">
          <Notice tone="amber">
            <Link href="/admin/members" className="underline">
              {t("adminPending")}: {pendingMembers}
            </Link>
          </Notice>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label={t("activeAssignments")} value={activeAssignments} />
        <Stat label={t("openMatches")} value={openMatches} />
        <Stat label={t("pendingApprovals")} value={pendingTime + pendingBasis} />
      </div>
      <Card className="mt-6" title={t("recentNotifications")}>
        {notifications.length === 0 ? (
          <Empty>{t("noNotifications")}</Empty>
        ) : (
          <ul className="divide-y divide-line">
            {notifications.map((n) => (
              <li key={n.id} className="flex items-start justify-between gap-4 py-3">
                <div>
                  <Link href={`/notifications/${n.id}`} className={`text-sm ${n.readAt ? "text-ink-3" : "font-semibold text-ink"}`}>
                    {n.title}
                  </Link>
                  {n.body && <p className="mt-0.5 text-xs text-ink-4">{n.body}</p>}
                </div>
                <span className="shrink-0 text-xs text-ink-4">{format.relativeTime(n.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
