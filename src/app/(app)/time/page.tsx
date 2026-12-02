import Link from "next/link";
import { getTranslations, getLocale } from "next-intl/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { weekStart } from "@/lib/billing";
import { dec, formatNumber } from "@/lib/money";
import { Card, Empty, PageHeader } from "@/components/ui";
import { TimeLogForm } from "@/components/time-log-form";

export default async function TimePage() {
  const user = await requireUser();
  const t = await getTranslations("time");
  const locale = await getLocale();
  const memberships = await db.teamMember.findMany({
    where: { userId: user.id, status: "ACCEPTED", assignment: { status: "ACTIVE" } },
    include: { assignment: { include: { clientOrg: true } }, timeEntries: { where: { weekStart: weekStart(new Date()) } } },
  });
  return (
    <div>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      {memberships.length === 0 ? (
        <Empty>{t("noActive")}</Empty>
      ) : (
        <div className="space-y-4">
          {memberships.map((m) => {
            const total = m.timeEntries.reduce((s, e) => s.add(e.quantity), dec(0));
            return (
              <Card
                key={m.id}
                title={m.assignment.title}
                actions={<Link href={`/assignments/${m.assignmentId}/time`} className="btn-ghost px-3 py-1 text-xs">{t("seeAll")}</Link>}
              >
                <p className="mb-3 text-xs text-ink-4">
                  {m.assignment.clientOrg?.name} · {t("thisWeek")}: {formatNumber(total, locale)} {m.rateUnit === "DAY" ? t("days") : t("hours")}
                </p>
                <TimeLogForm assignmentId={m.assignmentId} unit={m.rateUnit} returnTo="/time" />
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
