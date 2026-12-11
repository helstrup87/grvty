import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { readResetToken } from "@/lib/password";
import { Logo, Notice } from "@/components/ui";
import { BrandOrbit } from "@/components/brand-orbit";
import { SubmitButton } from "@/components/submit-button";
import { resetPassword } from "../actions";

/** Vælg en ny adgangskode fra linket i e-mailen. Tokenet bruges først, når koden gemmes. */
export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string; error?: string }> }) {
  const { token = "", error } = await searchParams;
  const t = await getTranslations("auth");
  const email = await readResetToken(token);
  const problem = error && ["short", "long", "email", "mismatch"].includes(error) ? (error as "short" | "long" | "email" | "mismatch") : null;
  return (
    <main className="space-stage flex min-h-screen flex-col justify-center px-6">
      <BrandOrbit
        stars
        className="left-[calc(50%-560px)] top-[calc(50%-400px)] w-[1120px] max-sm:left-[calc(50%-330px)] max-sm:top-[calc(50%-235px)] max-sm:w-[660px] max-sm:opacity-80"
      />
      <div className="mx-auto w-full max-w-md">
        <div className="mb-8">
          <Logo />
        </div>
        <div className="card bg-surface/75 p-6 backdrop-blur-md shadow-[0_40px_80px_-30px_rgb(0_0_0/0.9)]">
          <h1 className="text-[26px] font-extrabold tracking-[-0.03em]">{t("resetTitle")}</h1>
          {!email ? (
            <>
              <div className="mt-4">
                <Notice tone="pink">{t("errorReset")}</Notice>
              </div>
              <Link href="/login?mode=password" className="btn-secondary mt-5 w-full">
                {t("back")}
              </Link>
            </>
          ) : (
            <>
              <p className="mt-2 text-sm text-ink-3">{t("resetSubtitle", { email })}</p>
              {problem && (
                <div className="mt-4">
                  <Notice tone="pink">{t(`pw.${problem}`)}</Notice>
                </div>
              )}
              <form action={resetPassword} className="mt-6 space-y-4">
                <input type="hidden" name="token" value={token} />
                <input type="email" name="username" value={email} autoComplete="username" readOnly hidden />
                <div>
                  <label className="label" htmlFor="password">{t("newPassword")}</label>
                  <input id="password" name="password" type="password" required minLength={10} maxLength={200} autoComplete="new-password" className="input h-11 sm:h-[38px]" />
                </div>
                <div>
                  <label className="label" htmlFor="repeat">{t("repeatPassword")}</label>
                  <input id="repeat" name="repeat" type="password" required minLength={10} maxLength={200} autoComplete="new-password" className="input h-11 sm:h-[38px]" />
                </div>
                <SubmitButton className="btn-primary h-11 w-full text-sm sm:h-10">{t("saveAndLogIn")}</SubmitButton>
              </form>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
