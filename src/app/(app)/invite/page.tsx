import { getTranslations, getLocale } from "next-intl/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { Badge, Card, Empty, Notice, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { revokeInvitation, sendPlatformInvitation } from "./actions";

export default async function InvitePage({ searchParams }: { searchParams: Promise<{ sent?: string; error?: string }> }) {
  const user = await requireUser();
  const t = await getTranslations("invite");
  const tc = await getTranslations("common");
  const locale = await getLocale();
  const { sent, error } = await searchParams;
  const [invitations, invitees] = await Promise.all([
    db.invitation.findMany({ where: { invitedById: user.id, organizationId: null }, orderBy: { createdAt: "desc" }, take: 50 }),
    db.user.findMany({ where: { invitedById: user.id }, select: { id: true, name: true, email: true, status: true, createdAt: true } }),
  ]);
  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      {sent && <Notice tone="cyan">{t("sent")}</Notice>}
      {error && <Notice tone="pink">{error === "exists" ? t("exists") : tc("error")}</Notice>}
      <Card title={t("newInvitation")}>
        <form action={sendPlatformInvitation} className="grid gap-4 sm:grid-cols-2">
          <div>
            <span className="label">{t("email")}</span>
            <input name="email" type="email" required className="input" />
          </div>
          <div>
            <span className="label">{t("type")}</span>
            <select name="accountType" className="input">
              <option value="CONSULTANT">{t("consultant")}</option>
              <option value="CLIENT">{t("client")}</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <span className="label">{t("message")} ({tc("optional")})</span>
            <textarea name="message" rows={3} className="input" />
          </div>
          <div className="sm:col-span-2">
            <SubmitButton>{t("send")}</SubmitButton>
            <p className="mt-2 text-xs text-ink-4">{t("referralNote")}</p>
          </div>
        </form>
      </Card>
      <Card title={t("yourNetwork")}>
        {invitees.length === 0 ? (
          <Empty>{t("noInvitees")}</Empty>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {invitees.map((u) => (
              <li key={u.id} className="flex justify-between py-2">
                <span>{u.name ?? u.email}</span>
                <Badge tone={u.status === "APPROVED" ? "green" : "amber"}>{t(`userStatus.${u.status}`)}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title={t("sentInvitations")}>
        {invitations.length === 0 ? (
          <Empty>{t("none")}</Empty>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>{t("email")}</th>
                <th>{t("type")}</th>
                <th>{tc("status")}</th>
                <th>{tc("createdAt")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {invitations.map((i) => (
                <tr key={i.id}>
                  <td>{i.email}</td>
                  <td>{i.accountType === "CLIENT" ? t("client") : t("consultant")}</td>
                  <td><Badge>{t(`status.${i.status}`)}</Badge></td>
                  <td>{i.createdAt.toLocaleDateString(locale)}</td>
                  <td>
                    {i.status === "PENDING" && (
                      <form action={revokeInvitation}>
                        <input type="hidden" name="id" value={i.id} />
                        <button className="text-xs text-ink-4 hover:text-pink">{t("revoke")}</button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
