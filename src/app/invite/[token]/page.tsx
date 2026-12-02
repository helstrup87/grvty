import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { Logo, Notice } from "@/components/ui";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { SubmitButton } from "@/components/submit-button";
import { acceptInvitation } from "./actions";

export default async function AcceptInvitePage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ error?: string }> }) {
  const { token } = await params;
  const { error } = await searchParams;
  const t = await getTranslations("invite");
  const tw = await getTranslations("welcome");
  const inv = await db.invitation.findUnique({ where: { token }, include: { invitedBy: true, organization: true } });
  const user = await getCurrentUser();
  const valid = inv && inv.status === "PENDING" && inv.expiresAt > new Date();
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-6">
      <div className="mb-8 flex items-center justify-between">
        <Logo />
        <LocaleSwitcher />
      </div>
      <div className="card space-y-4">
        {!valid ? (
          <Notice tone="pink">{t("invalid")}</Notice>
        ) : (
          <>
            <h1 className="text-2xl font-bold">
              {t("acceptTitle", { name: inv.invitedBy.name ?? inv.invitedBy.email })}
            </h1>
            <p className="text-sm text-ink-3">
              {inv.organization ? t("joinOrg", { org: inv.organization.name }) : t("joinPlatform")}
            </p>
            {inv.message && <blockquote className="border-l-2 border-violet pl-3 text-sm text-lilac">{inv.message}</blockquote>}
            {error && (
              <Notice tone="pink">{error === "email" ? t("wrongEmail", { email: inv.email }) : error === "terms" ? t("mustAccept") : t("invalid")}</Notice>
            )}
            {!user ? (
              <Link href={`/login?callbackUrl=/invite/${token}`} className="btn-primary w-full">
                {t("loginToAccept", { email: inv.email })}
              </Link>
            ) : (
              <form action={acceptInvitation} className="space-y-4">
                <input type="hidden" name="token" value={token} />
                <div>
                  <span className="label">{tw("name")}</span>
                  <input name="name" defaultValue={user.name ?? ""} required className="input" />
                </div>
                {inv.accountType === "CLIENT" && !inv.organizationId && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <span className="label">{tw("companyName")}</span>
                      <input name="companyName" required className="input" />
                    </div>
                    <div>
                      <span className="label">{tw("cvr")}</span>
                      <input name="cvr" className="input" />
                    </div>
                  </div>
                )}
                <label className="flex items-start gap-3 text-sm">
                  <input type="checkbox" name="acceptTerms" required className="mt-1" />
                  <span>
                    {tw("acceptTerms")} · <Link href="/legal/TERMS" target="_blank" className="text-lilac underline">TERMS</Link> ·{" "}
                    <Link href="/legal/PRIVACY" target="_blank" className="text-lilac underline">PRIVACY</Link>
                  </span>
                </label>
                <SubmitButton className="btn-primary w-full">{t("accept")}</SubmitButton>
              </form>
            )}
          </>
        )}
      </div>
    </main>
  );
}
