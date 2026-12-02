import Link from "next/link";
import { getTranslations, getLocale } from "next-intl/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { dec, formatMoney, formatNumber } from "@/lib/money";
import { Card, Empty, PageHeader } from "@/components/ui";

export default async function ApprovalsPage() {
  const user = await requireUser();
  const t = await getTranslations("approvals");
  const locale = await getLocale();
  const orgIds = user.memberships
    .filter((m) => m.organization.type === "CLIENT" && m.roles.some((r) => r === "APPROVER" || r === "OWNER"))
    .map((m) => m.organizationId);
  const [sows, time, bases, milestones] = await Promise.all([
    db.sowVersion.findMany({
      where: { status: "PENDING_APPROVAL", sow: { assignment: { clientOrgId: { in: orgIds } } }, approvals: { none: { party: "CLIENT" } } },
      include: { sow: { include: { assignment: true } } },
    }),
    db.timeEntry.findMany({
      where: { status: "SUBMITTED", assignment: { clientOrgId: { in: orgIds } } },
      include: { assignment: true, teamMember: { include: { user: true } } },
      orderBy: { submittedAt: "asc" },
    }),
    db.invoiceBasis.findMany({ where: { status: "PENDING_CLIENT_APPROVAL", assignment: { clientOrgId: { in: orgIds } } }, include: { assignment: true } }),
    db.milestone.findMany({ where: { status: "DELIVERED", assignment: { clientOrgId: { in: orgIds } } }, include: { assignment: true } }),
  ]);
  const weeks = new Map<string, { assignmentId: string; title: string; who: string; week: string; total: ReturnType<typeof dec> }>();
  for (const e of time) {
    const k = `${e.assignmentId}|${e.teamMemberId}|${e.weekStart.toISOString()}`;
    const cur = weeks.get(k);
    weeks.set(k, {
      assignmentId: e.assignmentId,
      title: e.assignment.title,
      who: e.teamMember.user.name ?? e.teamMember.user.email,
      week: e.weekStart.toLocaleDateString(locale),
      total: (cur?.total ?? dec(0)).add(e.quantity),
    });
  }
  const nothing = sows.length + weeks.size + bases.length + milestones.length === 0;
  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      {nothing && <Empty>{t("empty")}</Empty>}
      {sows.length > 0 && (
        <Card title={t("sows")}>
          <ul className="divide-y divide-line text-sm">
            {sows.map((v) => (
              <li key={v.id} className="flex justify-between py-2">
                <span>{v.sow.assignment.title} · v{v.number}</span>
                <Link href={`/assignments/${v.sow.assignmentId}/sow`} className="text-lilac underline">{t("review")}</Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {weeks.size > 0 && (
        <Card title={t("time")}>
          <ul className="divide-y divide-line text-sm">
            {[...weeks.values()].map((w, i) => (
              <li key={i} className="flex justify-between py-2">
                <span>{w.title} · {w.who} · {t("weekOf", { date: w.week })} · {formatNumber(w.total, locale)}</span>
                <Link href={`/assignments/${w.assignmentId}/time`} className="text-lilac underline">{t("review")}</Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {milestones.length > 0 && (
        <Card title={t("milestones")}>
          <ul className="divide-y divide-line text-sm">
            {milestones.map((m) => (
              <li key={m.id} className="flex justify-between py-2">
                <span>{m.assignment.title} · {m.title}</span>
                <Link href={`/assignments/${m.assignmentId}/time`} className="text-lilac underline">{t("review")}</Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {bases.length > 0 && (
        <Card title={t("bases")}>
          <ul className="divide-y divide-line text-sm">
            {bases.map((b) => (
              <li key={b.id} className="flex justify-between py-2">
                <span>{b.reference} · {b.assignment.title} · {formatMoney(b.clientTotal, b.currency, locale)}</span>
                <Link href={`/assignments/${b.assignmentId}/billing`} className="text-lilac underline">{t("review")}</Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
