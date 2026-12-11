import { getTranslations } from "next-intl/server";
import { oauthSignIn } from "./actions";
import { LoginForm } from "./login-form";
import { env } from "@/lib/env";
import { Logo, Notice } from "@/components/ui";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { BrandOrbit } from "@/components/brand-orbit";
import { SubmitButton } from "@/components/submit-button";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string; error?: string; mode?: string; reset?: string }> }) {
  const { callbackUrl, error, mode, reset } = await searchParams;
  const t = await getTranslations("auth");
  const errorText =
    error === "Verification"
      ? t("errorVerification")
      : error === "password"
        ? t("errorPassword")
        : error === "locked"
          ? t("errorLocked")
          : error === "reset"
            ? t("errorReset")
            : t("errorGeneric");
  return (
    <main className="space-stage flex min-h-screen flex-col justify-center px-6">
      {/* Samme bane med stjerner som forsiden */}
      <BrandOrbit
        stars
        className="left-[calc(50%-560px)] top-[calc(50%-400px)] w-[1120px] max-sm:left-[calc(50%-330px)] max-sm:top-[calc(50%-235px)] max-sm:w-[660px] max-sm:opacity-80"
      />
      <div className="mx-auto w-full max-w-md">
      <div className="mb-8 flex items-center justify-between">
        <Logo />
        <LocaleSwitcher />
      </div>
      <div className="card bg-surface/75 p-6 backdrop-blur-md shadow-[0_40px_80px_-30px_rgb(0_0_0/0.9)]">
        <h1 className="text-[26px] font-extrabold tracking-[-0.03em]">{t("loginTitle")}</h1>
        <p className="mt-2 text-sm text-ink-3">{t("loginSubtitle")}</p>
        {error && (
          <div className="mt-4">
            <Notice tone="pink">{errorText}</Notice>
          </div>
        )}
        {reset === "sent" && (
          <div className="mt-4">
            <Notice tone="cyan">{t("resetSent")}</Notice>
          </div>
        )}
        <LoginForm callbackUrl={callbackUrl ?? "/dashboard"} initialMode={mode === "password" ? "password" : "link"} />
        {(env.googleEnabled || env.microsoftEnabled) && (
          <>
            <div className="my-6 flex items-center gap-3 text-xs text-ink-4">
              <div className="h-px flex-1 bg-line" />
              {t("orContinueWith")}
              <div className="h-px flex-1 bg-line" />
            </div>
            <form action={oauthSignIn} className="grid gap-2">
              <input type="hidden" name="callbackUrl" value={callbackUrl ?? "/dashboard"} />
              {env.googleEnabled && (
                <button name="provider" value="google" className="btn-secondary w-full">{t("google")}</button>
              )}
              {env.microsoftEnabled && (
                <button name="provider" value="microsoft-entra-id" className="btn-secondary w-full">{t("microsoft")}</button>
              )}
            </form>
          </>
        )}
        <p className="mt-6 text-xs text-ink-4">{t("newHere")}</p>
      </div>
      </div>
    </main>
  );
}
