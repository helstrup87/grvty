import { getTranslations, getLocale } from "next-intl/server";
import { db } from "@/lib/db";
import { dec, formatMoney } from "@/lib/money";
import { Card, Stat } from "@/components/ui";

export default async function AdminOverview() {
  const t = await getTranslations("adminPages");
  const locale = await getLocale();
  const [consultants, clients, pending, assignments, active, completed, bases, referralUsers, invitations, mutual] = await Promise.all([
    db.user.count({ where: { accountType: "CONSULTANT", status: "APPROVED", deletedAt: null } }),
    db.organization.count({ where: { type: "CLIENT" } }),
    db.user.count({ where: { status: { in: ["PENDING", "INVITED"] }, applicationMessage: { not: null } } }),
    db.assignment.count(),
    db.assignment.count({ where: { status: "ACTIVE" } }),
    db.assignment.count({ where: { status: "COMPLETED" } }),
    db.invoiceBasis.findMany({ where: { status: { in: ["APPROVED", "INVOICED", "PAID", "SETTLED"] } } }),
    db.assignment.count({ where: { originatorId: { not: null } } }),
    db.invitation.count({ where: { status: "ACCEPTED" } }),
    db.match.count({ where: { status: "MUTUAL" } }),
  ]);
  const sum = (k: "clientTotal" | "feeAmount" | "referralAmount") => bases.reduce((s, b) => s.add(b[k]), dec(0));
  const m = (v: unknown) => formatMoney(v as string, "DKK", locale);
  return (
    <div className="space-y-6">
      <p className="text-sm text-ink-3">{t("overviewIntro")}</p>
      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-4">
        <Stat label={t("consultants")} value={consultants} />
        <Stat label={t("clients")} value={clients} />
        <Stat label={t("pending")} value={pending} />
        <Stat label={t("acceptedInvitations")} value={invitations} />
        <Stat label={t("assignments")} value={assignments} hint={t("activeCompleted", { active, completed })} />
        <Stat label={t("originated")} value={referralUsers} hint={t("originatedHint")} />
        <Stat label={t("mutualMatches")} value={mutual} />
        <Stat label={t("volume")} value={m(sum("clientTotal"))} />
        <Stat label={t("fee")} value={m(sum("feeAmount"))} hint={t("feeHint")} />
        <Stat label={t("referral")} value={m(sum("referralAmount"))} />
      </div>
      <Card>
        <p className="text-xs text-ink-4">{t("disclaimer")}</p>
      </Card>
    </div>
  );
}
