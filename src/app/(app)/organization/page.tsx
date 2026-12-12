import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { hasOrgRole, requireUser } from "@/lib/session";
import { Badge, Card, Notice, PageHeader, Tabs } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { isSeller } from "@/lib/roles";
import { createOrganization, inviteColleague, updateMemberRoles, updateOrganization } from "./actions";

const ROLES = ["OWNER", "MANAGER", "APPROVER", "FINANCE"] as const;

function OrgFields({ org, t }: { org?: Record<string, unknown>; t: (k: string) => string }) {
  const v = (k: string) => (org?.[k] as string | null | undefined) ?? "";
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <span className="label">{t("name")}</span>
        <input name="name" required defaultValue={v("name")} className="input" />
      </div>
      <div>
        <span className="label">{t("cvr")}</span>
        <input name="cvr" defaultValue={v("cvr")} className="input" />
      </div>
      <div>
        <span className="label">{t("vatNumber")}</span>
        <input name="vatNumber" defaultValue={v("vatNumber")} className="input" />
      </div>
      <div className="sm:col-span-2">
        <span className="label">{t("address")}</span>
        <input name="address" defaultValue={v("address")} className="input" />
      </div>
      <div>
        <span className="label">{t("postalCode")}</span>
        <input name="postalCode" defaultValue={v("postalCode")} className="input" />
      </div>
      <div>
        <span className="label">{t("city")}</span>
        <input name="city" defaultValue={v("city")} className="input" />
      </div>
      <div>
        <span className="label">{t("country")}</span>
        <input name="country" defaultValue={v("country") || "DK"} className="input" />
      </div>
      <div>
        <span className="label">{t("billingEmail")}</span>
        <input name="billingEmail" type="email" defaultValue={v("billingEmail")} className="input" />
      </div>
      <div className="sm:col-span-2">
        <span className="label">{t("payoutReference")}</span>
        <input name="payoutReference" defaultValue={v("payoutReference")} className="input" />
        <p className="mt-1 text-xs text-ink-4">{t("payoutHint")}</p>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="vatRegistered" defaultChecked={org ? Boolean(org.vatRegistered) : true} />
        {t("vatRegistered")}
      </label>
    </div>
  );
}

export default async function OrganizationPage({
  searchParams,
}: {
  searchParams: Promise<{ org?: string; saved?: string; invited?: string; error?: string; new?: string }>;
}) {
  const user = await requireUser();
  const t = await getTranslations("org");
  const tc = await getTranslations("common");
  const sp = await searchParams;
  const orgId = sp.org ?? user.memberships[0]?.organizationId;
  const org = orgId && user.memberships.some((m) => m.organizationId === orgId)
    ? await db.organization.findUnique({
        where: { id: orgId },
        include: { memberships: { include: { user: true }, orderBy: { createdAt: "asc" } }, invitations: { where: { status: "PENDING" } } },
      })
    : null;
  const isOwner = org ? hasOrgRole(user, org.id, "OWNER") : false;
  // Teksten følger den valgte organisation (eller, uden organisation, rollen), ikke kontotypen.
  const hasType = (type: "CLIENT" | "SUPPLIER") => user.memberships.some((m) => m.organization.type === type);
  const defaultType = isSeller(user) && !hasType("SUPPLIER") ? "SUPPLIER" : hasType("SUPPLIER") || user.accountType === "CLIENT" ? "CLIENT" : "SUPPLIER";
  const viewType = org ? org.type : defaultType;

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} subtitle={viewType === "CLIENT" ? t("subtitleClient") : t("subtitleConsultant")} />
      {sp.saved && <Notice tone="cyan">{tc("saved")}</Notice>}
      {sp.invited && <Notice tone="cyan">{t("invited")}</Notice>}
      {sp.error && <Notice tone="pink">{t(`errors.${["owner", "self", "invite"].includes(sp.error) ? sp.error : "generic"}`)}</Notice>}
      {user.memberships.length > 0 && (
        <Tabs
          active={sp.new ? "new" : (org?.id ?? "")}
          items={[
            ...user.memberships.map((m) => ({ key: m.organizationId, href: `/organization?org=${m.organizationId}`, label: m.organization.name })),
            { key: "new", href: "/organization?new=1", label: `+ ${t("new")}` },
          ]}
        />
      )}
      {(sp.new || !org) && (
        <Card title={t("create")}>
          <form action={createOrganization} className="space-y-4">
            <fieldset className="grid gap-3 sm:grid-cols-2">
              <legend className="label">{t("kind")}</legend>
              {(["CLIENT", "SUPPLIER"] as const).map((type) => (
                <label key={type} className="cursor-pointer rounded-xl border border-line-2 p-4 has-[:checked]:border-violet has-[:checked]:bg-violet/10">
                  <input type="radio" name="type" value={type} defaultChecked={type === defaultType} className="sr-only" />
                  <div className="font-semibold text-ink">{t(`kinds.${type}`)}</div>
                  <div className="mt-1 text-xs text-ink-3">{type === "CLIENT" ? t("createClientHint") : t("createSupplierHint")}</div>
                </label>
              ))}
            </fieldset>
            <OrgFields t={t} />
            <SubmitButton>{t("create")}</SubmitButton>
          </form>
        </Card>
      )}
      {org && !sp.new && (
        <>
          <Card title={org.name} actions={<Badge tone={org.type === "CLIENT" ? "cyan" : "violet"}>{t(`type.${org.type}`)}</Badge>}>
            {isOwner ? (
              <form action={updateOrganization} className="space-y-4">
                <input type="hidden" name="id" value={org.id} />
                <OrgFields org={org as unknown as Record<string, unknown>} t={t} />
                <SubmitButton>{tc("save")}</SubmitButton>
              </form>
            ) : (
              <dl className="grid gap-2 text-sm sm:grid-cols-2">
                <div>CVR: {org.cvr ?? "–"}</div>
                <div>{org.address} {org.postalCode} {org.city}</div>
              </dl>
            )}
          </Card>
          <Card title={t("members")}>
            <p className="mb-4 text-xs text-ink-4">{t("rolesHelp")}</p>
            <ul className="divide-y divide-line">
              {org.memberships.map((m) => (
                <li key={m.id} className="py-3">
                  <form action={updateMemberRoles} className="flex flex-wrap items-center justify-between gap-3">
                    <input type="hidden" name="membershipId" value={m.id} />
                    <div className="text-sm">
                      <div className="text-ink">{m.user.name ?? m.user.email}</div>
                      <div className="text-xs text-ink-4">{m.user.email}</div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {ROLES.map((r) => (
                        <label key={r} className="flex cursor-pointer items-center gap-1 rounded-full border border-line-2 px-2.5 py-1 text-xs has-[:checked]:border-violet has-[:checked]:bg-violet/15">
                          <input type="checkbox" name="roles" value={r} defaultChecked={m.roles.includes(r)} disabled={!isOwner} className="sr-only" />
                          {t(`roles.${r}`)}
                        </label>
                      ))}
                      {isOwner && (
                        <>
                          <SubmitButton className="btn-ghost px-3 py-1 text-xs">{tc("save")}</SubmitButton>
                          {m.userId !== user.id && (
                            <SubmitButton className="btn-ghost px-3 py-1 text-xs text-pink" name="remove" value="1" confirm={t("confirmRemove")}>
                              {t("remove")}
                            </SubmitButton>
                          )}
                        </>
                      )}
                    </div>
                  </form>
                </li>
              ))}
              {org.invitations.map((i) => (
                <li key={i.id} className="flex justify-between py-3 text-sm text-ink-3">
                  {i.email} <Badge tone="amber">{t("invitationPending")}</Badge>
                </li>
              ))}
            </ul>
            {isOwner && (
              <form action={inviteColleague} className="mt-6 grid gap-3 border-t border-line pt-5 sm:grid-cols-[1fr_auto_auto] sm:items-end">
                <input type="hidden" name="id" value={org.id} />
                <div>
                  <span className="label">{t("inviteColleague")}</span>
                  <input name="email" type="email" required className="input" placeholder="kollega@firma.dk" />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ROLES.map((r) => (
                    <label key={r} className="flex cursor-pointer items-center rounded-full border border-line-2 px-2.5 py-2 text-xs has-[:checked]:border-violet has-[:checked]:bg-violet/15">
                      <input type="checkbox" name="roles" value={r} defaultChecked={r === "MANAGER"} className="sr-only" />
                      {t(`roles.${r}`)}
                    </label>
                  ))}
                </div>
                <SubmitButton className="btn-secondary">{t("sendInvite")}</SubmitButton>
              </form>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
