import Link from "next/link";
import { getTranslations, getLocale } from "next-intl/server";
import { db } from "@/lib/db";
import { Badge, Card, Empty } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { setMemberStatus, toggleAdmin, verifyCertification } from "../actions";

export default async function AdminMembers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const t = await getTranslations("admin");
  const tc = await getTranslations("common");
  const locale = await getLocale();
  const { q } = await searchParams;
  const [pending, members, certs] = await Promise.all([
    db.user.findMany({
      where: { status: { in: ["PENDING", "INVITED"] }, applicationMessage: { not: null }, deletedAt: null },
      include: { invitedBy: true, profile: true, memberships: { include: { organization: true } } },
      orderBy: { createdAt: "asc" },
    }),
    db.user.findMany({
      where: {
        deletedAt: null,
        status: { notIn: ["PENDING", "INVITED"] },
        ...(q ? { OR: [{ email: { contains: q, mode: "insensitive" } }, { name: { contains: q, mode: "insensitive" } }] } : {}),
      },
      include: { invitedBy: true, profile: true, memberships: { include: { organization: true } } },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    db.certification.findMany({
      where: { verified: false, fileId: { not: null } },
      include: { profile: { include: { user: true } } },
      orderBy: { createdAt: "asc" },
    }),
  ]);
  const orgs = (u: (typeof members)[number]) => u.memberships.map((m) => m.organization.name).join(", ");
  return (
    <div className="space-y-6">
      <Card title={`${t("pendingApplications")} (${pending.length})`}>
        {pending.length === 0 ? (
          <Empty>{t("noPending")}</Empty>
        ) : (
          <ul className="divide-y divide-line">
            {pending.map((u) => (
              <li key={u.id} className="grid gap-3 py-4 sm:grid-cols-[1fr_auto]">
                <div className="text-sm">
                  <div className="font-semibold text-ink">
                    {u.name ?? u.email} <span className="font-normal text-ink-3">· {u.email}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-2 text-xs text-ink-3">
                    <Badge tone={u.accountType === "CLIENT" ? "cyan" : "violet"}>{t(`accountType.${u.accountType}`)}</Badge>
                    {orgs(u) && <span>{orgs(u)}</span>}
                    {u.invitedBy && <span>{t("invitedBy", { name: u.invitedBy.name ?? u.invitedBy.email })}</span>}
                    {u.profile && <Badge tone={u.profile.status === "APPROVED" ? "green" : "amber"}>{t("profile")}: {u.profile.status}</Badge>}
                  </div>
                  {u.applicationMessage && <p className="mt-2 text-ink-2">{u.applicationMessage}</p>}
                  {u.profile && (
                    <Link href={`/consultants/${u.id}`} className="mt-1 inline-block text-xs text-lilac underline">
                      {t("viewProfile")}
                    </Link>
                  )}
                </div>
                <div className="flex gap-2">
                  <form action={setMemberStatus}>
                    <input type="hidden" name="id" value={u.id} />
                    <input type="hidden" name="status" value="APPROVED" />
                    <SubmitButton>{tc("approve")}</SubmitButton>
                  </form>
                  <form action={setMemberStatus}>
                    <input type="hidden" name="id" value={u.id} />
                    <input type="hidden" name="status" value="REJECTED" />
                    <SubmitButton className="btn-danger" confirm={t("confirmReject")}>{tc("reject")}</SubmitButton>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title={t("certificationsToVerify")}>
        {certs.length === 0 ? (
          <Empty>{t("noCertifications")}</Empty>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {certs.map((c) => (
              <li key={c.id} className="flex items-center justify-between py-2">
                <span>
                  {c.profile.user.name ?? c.profile.user.email}: <strong>{c.name}</strong> {c.issuer && `· ${c.issuer}`}{" "}
                  <a href={`/api/files/${c.fileId}`} target="_blank" className="text-lilac underline">{t("evidence")}</a>
                </span>
                <form action={verifyCertification}>
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="verified" value="1" />
                  <SubmitButton className="btn-secondary">{t("markVerified")}</SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title={t("allMembers")}>
        <form className="mb-4 flex gap-2">
          <input name="q" defaultValue={q} placeholder={t("search")} className="input max-w-xs" />
          <button className="btn-secondary">{t("searchButton")}</button>
        </form>
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>{t("member")}</th>
                <th>{t("type")}</th>
                <th>{t("organizations")}</th>
                <th>{tc("status")}</th>
                <th>{tc("createdAt")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {members.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div className="text-ink">{u.name ?? "–"}</div>
                    <div className="text-xs text-ink-4">{u.email}</div>
                  </td>
                  <td>
                    {t(`accountType.${u.accountType}`)} {u.isAdmin && <Badge tone="pink">admin</Badge>}
                  </td>
                  <td className="text-xs">{orgs(u) || "–"}</td>
                  <td>
                    <Badge tone={u.status === "APPROVED" ? "green" : "pink"}>{u.status}</Badge>
                  </td>
                  <td className="text-xs">{u.createdAt.toLocaleDateString(locale)}</td>
                  <td>
                    <div className="flex flex-wrap gap-2">
                      {u.status === "APPROVED" ? (
                        <form action={setMemberStatus}>
                          <input type="hidden" name="id" value={u.id} />
                          <input type="hidden" name="status" value="SUSPENDED" />
                          <SubmitButton className="btn-ghost px-2 py-1 text-xs" confirm={t("confirmSuspend")}>{t("suspend")}</SubmitButton>
                        </form>
                      ) : (
                        <form action={setMemberStatus}>
                          <input type="hidden" name="id" value={u.id} />
                          <input type="hidden" name="status" value="APPROVED" />
                          <SubmitButton className="btn-ghost px-2 py-1 text-xs">{t("reactivate")}</SubmitButton>
                        </form>
                      )}
                      <form action={toggleAdmin}>
                        <input type="hidden" name="id" value={u.id} />
                        <SubmitButton className="btn-ghost px-2 py-1 text-xs" confirm={t("confirmAdmin")}>
                          {u.isAdmin ? t("removeAdmin") : t("makeAdmin")}
                        </SubmitButton>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
