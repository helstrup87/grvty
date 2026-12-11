"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { SubmitButton } from "@/components/submit-button";
import { emailSignIn, passwordSignIn, requestPasswordReset } from "./actions";

type Mode = "link" | "password" | "forgot";

/** Login: link pr. e-mail (standard), adgangskode eller "glemt adgangskode". E-mailen følger med mellem tilstandene. */
export function LoginForm({ callbackUrl, initialMode }: { callbackUrl: string; initialMode: Mode }) {
  const t = useTranslations("auth");
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState("");
  const action = mode === "link" ? emailSignIn : mode === "password" ? passwordSignIn : requestPasswordReset;
  const swap = "text-[13px] font-semibold text-lilac hover:text-ink";

  return (
    <div className="mt-6">
      {mode === "forgot" && <p className="mb-4 text-sm text-ink-3">{t("forgotHint")}</p>}
      <form action={action} className="space-y-4" key={mode}>
        <input type="hidden" name="callbackUrl" value={callbackUrl} />
        <div>
          <label className="label" htmlFor="email">{t("email")}</label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete={mode === "password" ? "username" : "email"}
            className="input h-11 sm:h-[38px]"
            placeholder="navn@firma.dk"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        {mode === "password" && (
          <div>
            <div className="flex items-baseline justify-between">
              <label className="label" htmlFor="password">{t("password")}</label>
              <button type="button" onClick={() => setMode("forgot")} className="mb-1.5 text-xs font-semibold text-ink-3 hover:text-ink">
                {t("forgot")}
              </button>
            </div>
            <input id="password" name="password" type="password" required autoComplete="current-password" autoFocus className="input h-11 sm:h-[38px]" />
          </div>
        )}
        {mode === "password" && <p className="text-xs text-ink-4">{t("noPasswordHint")}</p>}
        <SubmitButton className="btn-primary h-11 w-full text-sm sm:h-10">
          {mode === "link" ? t("sendLink") : mode === "password" ? t("logIn") : t("sendReset")}
        </SubmitButton>
      </form>
      <div className="mt-4 text-center">
        {mode === "link" ? (
          <button type="button" onClick={() => setMode("password")} className={swap}>
            {t("usePassword")}
          </button>
        ) : mode === "password" ? (
          <button type="button" onClick={() => setMode("link")} className={swap}>
            {t("useLink")}
          </button>
        ) : (
          <button type="button" onClick={() => setMode("password")} className={swap}>
            {t("back")}
          </button>
        )}
      </div>
    </div>
  );
}
