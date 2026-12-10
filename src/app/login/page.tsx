import { getTranslations } from "next-intl/server";
import { emailSignIn, oauthSignIn } from "./actions";
import { env } from "@/lib/env";
import { Logo, Notice } from "@/components/ui";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { BrandOrbit } from "@/components/brand-orbit";
import { SubmitButton } from "@/components/submit-button";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string; error?: string }> }) {
  const { callbackUrl, error } = await searchParams;
  const t = await getTranslations("auth");
  return (
    <main className="space-stage flex min-h-screen flex-col justify-center px-6">
      <BrandOrbit className="left-[calc(50%-550px)] top-[calc(50%-392px)] w-[1100px] max-sm:left-[calc(50%-250px)] max-sm:top-[calc(50%-178px)] max-sm:w-[500px]" />
      <div className="mx-auto w-full max-w-md">
      <div className="mb-8 flex items-center justify-between">
        <Logo />
        <LocaleSwitcher />
      </div>
      <div className="card bg-surface/95 p-7 shadow-[0_40px_80px_-30px_rgb(0_0_0/0.9)]">
        <h1 className="text-[26px] font-extrabold tracking-[-0.03em]">{t("loginTitle")}</h1>
        <p className="mt-2 text-sm text-ink-3">{t("loginSubtitle")}</p>
        {error && (
          <div className="mt-4">
            <Notice tone="pink">{error === "Verification" ? t("errorVerification") : t("errorGeneric")}</Notice>
          </div>
        )}
        <form action={emailSignIn} className="mt-6 space-y-4">
          <input type="hidden" name="callbackUrl" value={callbackUrl ?? "/dashboard"} />
          <div>
            <label className="label" htmlFor="email">{t("email")}</label>
            <input id="email" name="email" type="email" required autoComplete="email" className="input" placeholder="navn@firma.dk" />
          </div>
          <SubmitButton className="btn-primary w-full">{t("sendLink")}</SubmitButton>
        </form>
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
