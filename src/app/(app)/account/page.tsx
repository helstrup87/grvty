import Link from "next/link";
import { getTranslations, getLocale } from "next-intl/server";
import { db } from "@/lib/db";
import { requireUser, requiresTwoFactor } from "@/lib/session";
import { Badge, Card, Notice, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { themeOf } from "@/lib/theme";
import { deleteAccount, removePassword, setPassword, updateAccount } from "./actions";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string; pw?: string }> }) {
  const user = await requireUser({ allowPending: true });
  const t = await getTranslations("account");
  const ta = await getTranslations("auth");
  const tc = await getTranslations("common");
  const locale = await getLocale();
  const sp = await searchParams;
  const acceptances = await db.legalAcceptance.findMany({ where: { userId: user.id }, include: { document: true }, orderBy: { acceptedAt: "desc" } });
  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} />
      {sp.saved && <Notice tone="cyan">{tc("saved")}</Notice>}
      {sp.error && <Notice tone="pink">{t(`errors.${sp.error === "active" ? "active" : "confirm"}`)}</Notice>}
      <Card title={t("details")}>
        <form action={updateAccount} className="flex flex-wrap items-end gap-3">
          <div>
            <span className="label">{t("name")}</span>
            <input name="name" defaultValue={user.name ?? ""} className="input" />
          </div>
          <div>
            <span className="label">{t("email")}</span>
            <input value={user.email} disabled className="input opacity-60" />
          </div>
          <SubmitButton>{tc("save")}</SubmitButton>
        </form>
        <div className="mt-4 flex items-center gap-3 text-sm">
          {tc("language")}: <LocaleSwitcher />
        </div>
      </Card>
      <Card title={t("appearance")}>
        <p className="mb-4 text-sm text-ink-3">{t("appearanceBody")}</p>
        <ThemeSwitcher current={themeOf(user.theme)} />
      </Card>
      <Card title={t("security")}>
        <p className="text-sm">
          {t("twoFactor")}: {user.totpEnabled ? <Badge tone="green">{t("enabled")}</Badge> : <Badge>{t("disabled")}</Badge>}
          {requiresTwoFactor(user) && <span className="ml-2 text-xs text-ink-4">{t("requiredForRole")}</span>}
        </p>
        {!user.totpEnabled && <Link href="/security/2fa" className="btn-secondary mt-3">{t("enable2fa")}</Link>}

        <div id="password" className="mt-6 scroll-mt-24 border-t border-line pt-5">
          <h3 className="font-semibold text-ink">{t("password")}</h3>
          <p className="mt-1 text-sm text-ink-3">
            {user.passwordHash && user.passwordSetAt
              ? t("passwordSetOn", { date: user.passwordSetAt.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" }) })
              : t("passwordNone")}
          </p>
          {sp.pw === "saved" && <div className="mt-3"><Notice tone="cyan">{t("passwordSaved")}</Notice></div>}
          {sp.pw === "removed" && <div className="mt-3"><Notice tone="cyan">{t("passwordRemoved")}</Notice></div>}
          {sp.pw && ["short", "long", "email", "mismatch", "current"].includes(sp.pw) && (
            <div className="mt-3"><Notice tone="pink">{ta(`pw.${sp.pw as "short" | "long" | "email" | "mismatch" | "current"}`)}</Notice></div>
          )}
          <form action={setPassword} className="mt-4 grid max-w-md gap-3">
            <input type="email" name="username" value={user.email} autoComplete="username" readOnly hidden />
            {user.passwordHash && (
              <label>
                <span className="label">{t("currentPassword")}</span>
                <input name="current" type="password" required autoComplete="current-password" className="input h-11 sm:h-[38px]" />
              </label>
            )}
            <label>
              <span className="label">{ta("newPassword")}</span>
              <input name="password" type="password" required minLength={10} maxLength={200} autoComplete="new-password" className="input h-11 sm:h-[38px]" />
            </label>
            <label>
              <span className="label">{ta("repeatPassword")}</span>
              <input name="repeat" type="password" required minLength={10} maxLength={200} autoComplete="new-password" className="input h-11 sm:h-[38px]" />
            </label>
            <div>
              <SubmitButton className="btn-secondary">{user.passwordHash ? t("changePassword") : t("choosePassword")}</SubmitButton>
            </div>
          </form>
          {user.passwordHash && (
            <details className="mt-4 max-w-md text-sm">
              <summary className="cursor-pointer text-ink-3 hover:text-ink">{t("removePassword")}</summary>
              <form action={removePassword} className="mt-3 flex flex-wrap items-end gap-2">
                <label className="min-w-0 flex-1">
                  <span className="label">{t("currentPassword")}</span>
                  <input name="current" type="password" required autoComplete="current-password" className="input" />
                </label>
                <SubmitButton className="btn-ghost">{t("removePassword")}</SubmitButton>
              </form>
            </details>
          )}
        </div>
      </Card>
      <Card title={t("legal")}>
        <ul className="space-y-1 text-sm">
          {acceptances.map((a) => (
            <li key={a.id}>
              <Link href={`/legal/${a.document.kind}`} className="text-lilac underline">{a.document.title}</Link> v{a.document.version} · {t("acceptedAt")} {a.acceptedAt.toLocaleDateString(locale)}
            </li>
          ))}
          {acceptances.length === 0 && <li className="text-ink-4">–</li>}
        </ul>
      </Card>
      <Card title={t("privacy")}>
        <p className="text-sm text-ink-3">{t("privacyBody")}</p>
        <a href="/api/account/export" className="btn-secondary mt-3">{t("export")}</a>
        <form action={deleteAccount} className="mt-6 space-y-3 border-t border-line pt-5">
          <p className="text-sm text-pink">{t("deleteWarning")}</p>
          <div className="flex flex-wrap gap-2">
            <input name="confirm" placeholder={t("deleteConfirmPh")} className="input max-w-xs" />
            <SubmitButton className="btn-danger" confirm={t("deleteConfirm")}>{t("delete")}</SubmitButton>
          </div>
        </form>
      </Card>
    </div>
  );
}
