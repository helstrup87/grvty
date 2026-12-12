import Link from "next/link";
import { sellerWhere } from "@/lib/roles";
import { redirect } from "next/navigation";
import { getTranslations, getLocale } from "next-intl/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { canManage, currentSowVersion, loadAssignment } from "@/lib/assignments";
import { teamTermsOf } from "@/lib/team-model";
import { formatMoney } from "@/lib/money";
import { Badge, Card, Empty, Notice } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { addTeamMember, leaveTeam, removeTeamMember, setSupplierOrg } from "../../actions";

export default async function TeamPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ q?: string; add?: string; error?: string; added?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser();
  const { a, access } = await loadAssignment(id, user);
  if (access !== "participant") redirect(`/assignments/${id}`);
  const t = await getTranslations("team");
  const tc = await getTranslations("common");
  const tp = await getTranslations("profile");
  const locale = await getLocale();
  const manage = canManage(user, a) && a.status !== "COMPLETED" && a.status !== "CANCELLED";
  const team = a.team.filter((m) => m.status !== "REMOVED");
  const me = team.find((m) => m.userId === user.id);
  // Teammodellen står i SoW'en (seneste version) og låses med den.
  const teamTerms = teamTermsOf(currentSowVersion(a)?.content);
  const leadM = team.find((m) => m.userId === teamTerms.leadUserId);
  const ts = await getTranslations("sow");
  const mySupplierOrgs = user.memberships.filter((m) => m.organization.type === "SUPPLIER");

  const addCandidate = sp.add
    ? await db.user.findFirst({ where: { id: sp.add, status: "APPROVED", ...sellerWhere }, include: { profile: true } })
    : null;
  const results =
    manage && sp.q
      ? await db.user.findMany({
          where: {
            status: "APPROVED",
            profile: { status: "APPROVED", visibility: { not: "ANONYMOUS" } },
            OR: [
              { name: { contains: sp.q, mode: "insensitive" } },
              { email: { equals: sp.q.toLowerCase() } },
              { profile: { capabilities: { has: sp.q } } },
              { profile: { headline: { contains: sp.q, mode: "insensitive" } } },
            ],
          },
          include: { profile: true },
          take: 10,
        })
      : [];

  return (
    <div className="space-y-6">
      {sp.added && <Notice tone="cyan">{t("added")}</Notice>}
      {sp.error && <Notice tone="pink">{t(`errors.${sp.error === "rate" ? "rate" : "consultant"}`)}</Notice>}
      <Card title={t("title")}>
        {team.length === 0 ? (
          <Empty>{t("empty")}</Empty>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>{t("member")}</th>
                <th>{t("role")}</th>
                <th>{t("rate")}</th>
                <th>{t("allocation")}</th>
                <th>{t("company")}</th>
                <th>{tc("status")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {team.map((m) => (
                <tr key={m.id}>
                  <td>
                    <Link href={`/consultants/${m.userId}`} className="text-ink hover:underline">{m.user.name ?? m.user.email}</Link>
                    {a.originatorId === m.userId && <Badge tone="violet">{t("originator")}</Badge>}
                    {leadM?.id === m.id && <> <Badge tone="violet">{ts("leadBadge")}</Badge></>}
                  </td>
                  <td>{m.roleTitle ?? "–"}</td>
                  <td>{formatMoney(m.rate, a.currency, locale)} / {t(`unit.${m.rateUnit}`)}</td>
                  <td>{m.allocation ?? "–"}</td>
                  <td className="text-xs">{m.supplierOrg?.name ?? <span className="text-pink">{t("noCompany")}</span>}</td>
                  <td><Badge tone={m.status === "ACCEPTED" ? "green" : "amber"}>{t(`status.${m.status}`)}</Badge></td>
                  <td>
                    {manage && m.status !== "ACCEPTED" && (
                      <form action={removeTeamMember}>
                        <input type="hidden" name="id" value={id} />
                        <input type="hidden" name="teamMemberId" value={m.id} />
                        <button className="text-xs text-ink-4 hover:text-pink">{t("remove")}</button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="mt-3 text-xs text-ink-4">{t("rateNote")}</p>
        {team.length > 1 && (
          <p className="mt-2 text-xs text-ink-3">
            {leadM
              ? ts("teamModelLead", { name: leadM.user.name ?? leadM.user.email, company: leadM.supplierOrg?.name ?? "–" })
              : ts("teamModelIndividual")}{" "}
            <Link href={`/assignments/${id}/sow`} className="text-lilac underline">{t("teamModelInSow")}</Link>
          </p>
        )}
      </Card>

      {me && (
        <Card title={t("yourParticipation")}>
          <div className="flex flex-wrap items-end gap-4">
            {mySupplierOrgs.length > 0 ? (
              <form action={setSupplierOrg} className="flex items-end gap-2">
                <input type="hidden" name="id" value={id} />
                <div>
                  <span className="label">{t("invoiceVia")}</span>
                  <select name="supplierOrgId" defaultValue={me.supplierOrgId ?? ""} className="input">
                    {mySupplierOrgs.map((m) => <option key={m.organizationId} value={m.organizationId}>{m.organization.name}</option>)}
                  </select>
                </div>
                <SubmitButton className="btn-secondary">{tc("save")}</SubmitButton>
              </form>
            ) : (
              <Notice tone="amber">
                {t("createCompany")} <Link href="/organization?new=1" className="underline">{t("createCompanyLink")}</Link>
              </Notice>
            )}
            {me.status === "PROPOSED" && (
              <form action={leaveTeam}>
                <input type="hidden" name="id" value={id} />
                <SubmitButton className="btn-ghost" confirm={t("confirmDecline")}>{t("decline")}</SubmitButton>
              </form>
            )}
          </div>
          {me.status === "PROPOSED" && <p className="mt-3 text-sm text-ink-3">{t("acceptViaSow")}</p>}
        </Card>
      )}

      {manage && (
        <Card title={t("addMember")}>
          <p className="mb-3 text-sm text-ink-3">
            {t("addHint")} <Link href={`/assignments/${id}/matches`} className="text-lilac underline">{t("seeMatches")}</Link>
          </p>
          <form className="mb-4 flex gap-2">
            <input name="q" defaultValue={sp.q} placeholder={t("searchPh")} className="input max-w-sm" />
            <button className="btn-secondary">{t("search")}</button>
          </form>
          {results.length > 0 && (
            <ul className="mb-4 divide-y divide-line text-sm">
              {results.map((u) => (
                <li key={u.id} className="flex items-center justify-between py-2">
                  <span>{u.name ?? u.email} <span className="text-ink-4">· {u.profile?.headline}</span></span>
                  <Link href={`/assignments/${id}/team?add=${u.id}`} className="btn-ghost px-3 py-1 text-xs">{t("select")}</Link>
                </li>
              ))}
            </ul>
          )}
          {addCandidate && (
            <form action={addTeamMember} className="grid gap-3 rounded-xl border border-line p-4 sm:grid-cols-3">
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="userId" value={addCandidate.id} />
              <div className="sm:col-span-3 text-sm font-semibold text-ink">
                {addCandidate.name} · {addCandidate.profile?.dayRate ? `${formatMoney(addCandidate.profile.dayRate, "DKK", locale)}/${tp("day")}` : ""}
              </div>
              <div>
                <span className="label">{t("role")}</span>
                <input name="roleTitle" className="input" />
              </div>
              <div>
                <span className="label">{t("rateUnit")}</span>
                <select name="rateUnit" className="input">
                  <option value="DAY">{t("unit.DAY")}</option>
                  <option value="HOUR">{t("unit.HOUR")}</option>
                  <option value="FIXED">{t("unit.FIXED")}</option>
                </select>
              </div>
              <div>
                <span className="label">{t("rate")} (DKK)</span>
                <input name="rate" defaultValue={addCandidate.profile?.dayRate?.toString() ?? ""} className="input" />
              </div>
              <div>
                <span className="label">{t("allocation")}</span>
                <input name="allocation" placeholder="3 dage/uge" className="input" />
              </div>
              <div>
                <span className="label">{t("plannedQuantity")}</span>
                <input name="plannedQuantity" className="input" />
              </div>
              <div className="flex items-end">
                <SubmitButton>{t("propose")}</SubmitButton>
              </div>
            </form>
          )}
        </Card>
      )}
    </div>
  );
}
