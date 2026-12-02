import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { Card, Notice, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { createAssignment } from "../actions";

export default async function NewAssignmentPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser();
  const t = await getTranslations("assignments");
  const { error } = await searchParams;
  const clientOrgs = user.memberships.filter((m) => m.organization.type === "CLIENT" && m.roles.some((r) => r === "OWNER" || r === "MANAGER"));
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader eyebrow={t("newEyebrow")} title={t("newTitle")} subtitle={t("newSubtitle")} />
      {error && <div className="mb-4"><Notice tone="pink">{t("errors.title")}</Notice></div>}
      <form action={createAssignment} className="space-y-6">
        <Card title={t("whatDoYouNeed")}>
          <div className="space-y-4">
            <div>
              <span className="label">{t("fields.title")}</span>
              <input name="title" required minLength={3} className="input" placeholder={t("fields.titlePh")} />
            </div>
            <div>
              <span className="label">{t("fields.description")}</span>
              <textarea name="description" rows={4} className="input" placeholder={t("fields.descriptionPh")} />
            </div>
          </div>
        </Card>
        <Card title={t("forWhom")}>
          <div className="space-y-4">
            {clientOrgs.length > 0 && (
              <div>
                <span className="label">{t("fields.clientOrg")}</span>
                <select name="clientOrgId" className="input" defaultValue={clientOrgs[0].organizationId}>
                  {clientOrgs.map((m) => (
                    <option key={m.organizationId} value={m.organizationId}>{m.organization.name}</option>
                  ))}
                  <option value="">{t("fields.otherClient")}</option>
                </select>
              </div>
            )}
            <p className="text-xs text-ink-4">{t("originatorHint")}</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <span className="label">{t("fields.clientContactName")}</span>
                <input name="clientContactName" className="input" />
              </div>
              <div>
                <span className="label">{t("fields.clientContactEmail")}</span>
                <input name="clientContactEmail" type="email" className="input" />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="inviteClient" defaultChecked /> {t("fields.inviteClient")}
            </label>
          </div>
        </Card>
        <Card title={t("visibilityAndComp")}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <span className="label">{t("fields.visibility")}</span>
              <select name="visibility" className="input">
                <option value="OPEN">{t("visibility.OPEN")}</option>
                <option value="CONFIDENTIAL">{t("visibility.CONFIDENTIAL")}</option>
              </select>
            </div>
            <div>
              <span className="label">{t("fields.compensationType")}</span>
              <select name="compensationType" className="input">
                <option value="CASH">{t("compensation.CASH")}</option>
                <option value="HYBRID">{t("compensation.HYBRID")}</option>
                <option value="EQUITY">{t("compensation.EQUITY")}</option>
              </select>
            </div>
            <div>
              <span className="label">{t("fields.cashSharePct")}</span>
              <input name="cashSharePct" inputMode="decimal" className="input" placeholder="50" />
            </div>
            <div className="sm:col-span-2">
              <span className="label">{t("fields.equityTerms")}</span>
              <textarea name="equityTerms" rows={2} className="input" />
            </div>
          </div>
          <p className="mt-3 text-xs text-ink-4">{t("equityDisclaimer")}</p>
        </Card>
        <SubmitButton>{t("createAndScope")}</SubmitButton>
      </form>
    </div>
  );
}
