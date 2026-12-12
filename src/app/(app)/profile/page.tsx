import { redirect } from "next/navigation";
import { isSeller } from "@/lib/roles";
import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { ensureProfile } from "@/lib/profile";
import { reputationFor } from "@/lib/reputation";
import { Badge, Card, Notice, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { ProfileCard } from "@/components/profile/profile-card";
import { ProfileDetailsForm } from "@/components/profile/profile-forms";
import { TermsEditorServer } from "@/components/profile/terms-editor-server";
import { addCertification, approveProfile, removeCertification, unpublishProfile } from "../onboarding/actions";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ edit?: string; approved?: string }> }) {
  const user = await requireUser();
  if (!isSeller(user) && !user.profile) redirect("/onboarding");
  const t = await getTranslations("profile");
  const tc = await getTranslations("common");
  const { edit, approved } = await searchParams;
  const base = await ensureProfile(user.id);
  const profile = await db.consultantProfile.findUniqueOrThrow({ where: { id: base.id }, include: { certifications: true } });
  const reputation = await reputationFor(user.id);
  if (edit === "terms") {
    const tt = await getTranslations("onboarding");
    return (
      <div>
        <PageHeader title={tt("heads.terms.title")} keyword={tt("heads.terms.keyword")} subtitle={tt("heads.terms.subtitle")} />
        <TermsEditorServer profile={profile} returnTo="/profile" backHref="/profile" submit="save" />
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        keyword={user.name ?? undefined}
        subtitle={t("subtitle")}
        actions={
          <>
            <a href="/profile?edit=details" className="btn-secondary">{t("editDetails")}</a>
            <a href="/profile?edit=terms" className="btn-secondary">{t("editTerms")}</a>
          </>
        }
      />
      {approved && <Notice tone="cyan">{t("approvedNotice")}</Notice>}
      {edit === "details" && (
        <Card title={t("editDetails")}>
          <ProfileDetailsForm profile={profile} name={user.name ?? ""} returnTo="/profile" />
        </Card>
      )}
      <ProfileCard profile={profile} name={user.name} reputation={reputation} />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-ink-3">
            {t("visibility")}: <Badge tone="violet">{t(`visibilityOptions.${profile.visibility}`)}</Badge>
            {profile.visibility === "ANONYMOUS" && <span className="ml-2">({t("alias")}: {profile.anonymousAlias})</span>}
          </div>
          {profile.status === "APPROVED" ? (
            <form action={unpublishProfile}>
              <SubmitButton className="btn-ghost">{t("unpublish")}</SubmitButton>
            </form>
          ) : (
            <form action={approveProfile}>
              <SubmitButton>{t("publish")}</SubmitButton>
            </form>
          )}
        </div>
      </Card>
      <Card title={t("certifications")} className="scroll-mt-8">
        <div id="certifications" />
        <ul className="mb-5 divide-y divide-line">
          {profile.certifications.map((c) => (
            <li key={c.id} className="flex items-center justify-between py-2 text-sm">
              <span>
                {c.name} {c.issuer && <span className="text-ink-4">· {c.issuer}</span>}{" "}
                {c.verified ? <Badge tone="green">{tc("provenance.VERIFIED")}</Badge> : <Badge>{tc("provenance.SELF")}</Badge>}
                {c.fileId && !c.verified && <span className="ml-2 text-xs text-ink-4">{t("awaitingVerification")}</span>}
              </span>
              <form action={removeCertification}>
                <input type="hidden" name="id" value={c.id} />
                <button className="text-xs text-ink-4 hover:text-pink">{tc("delete")}</button>
              </form>
            </li>
          ))}
        </ul>
        <form action={addCertification} className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
          <div>
            <span className="label">{t("certName")}</span>
            <input name="name" required className="input" />
          </div>
          <div>
            <span className="label">{t("certIssuer")}</span>
            <input name="issuer" className="input" />
          </div>
          <div>
            <span className="label">{t("certFile")}</span>
            <input name="file" type="file" accept=".pdf,.png,.jpg,.jpeg" className="text-xs" />
          </div>
          <SubmitButton className="btn-secondary">{t("addCert")}</SubmitButton>
        </form>
        <p className="mt-2 text-xs text-ink-4">{t("certHint")}</p>
      </Card>
    </div>
  );
}
