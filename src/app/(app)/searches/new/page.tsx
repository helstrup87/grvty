import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { Card, Notice, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { createSearch } from "../actions";

export default async function NewSearchPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser();
  const t = await getTranslations("searches");
  const tc = await getTranslations("common");
  const { error } = await searchParams;
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t("newTitle")} subtitle={t("newSubtitle")} />
      {error && <div className="mb-4"><Notice tone="pink">{tc("error")}</Notice></div>}
      <form action={createSearch}>
        <Card>
          <div className="space-y-4">
            <div>
              <span className="label">{t("fieldTitle")}</span>
              <input name="title" required className="input" placeholder={t("fieldTitlePh")} />
              <p className="mt-1 text-xs text-ink-4">{t("onlyYou")}</p>
            </div>
            <div>
              <span className="label">{t("criteria")}</span>
              <textarea name="criteria" required rows={5} className="input" placeholder={t("criteriaPh")} />
              <p className="mt-1 text-xs text-ink-4">{t("criteriaHint")}</p>
            </div>
            <div>
              <span className="label">{t("publicSummary")}</span>
              <textarea name="publicSummary" required rows={3} className="input" placeholder={t("publicSummaryPh")} />
              <p className="mt-1 text-xs text-ink-4">{t("publicSummaryHint")}</p>
            </div>
            <div>
              <span className="label">{t("capabilities")}</span>
              <input name="capabilities" className="input" placeholder="M&A, Due diligence, Software" />
            </div>
            {user.memberships.length > 0 && (
              <div>
                <span className="label">{t("onBehalfOf")}</span>
                <select name="organizationId" className="input">
                  <option value="">{t("personal")}</option>
                  {user.memberships.map((m) => <option key={m.organizationId} value={m.organizationId}>{m.organization.name}</option>)}
                </select>
              </div>
            )}
            <Notice>{t("howItWorks")}</Notice>
            <SubmitButton>{t("create")}</SubmitButton>
          </div>
        </Card>
      </form>
    </div>
  );
}
