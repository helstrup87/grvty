import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/ui";

export default async function CheckEmail() {
  const t = await getTranslations("auth");
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
      <Logo className="mb-8" />
      <div className="card">
        <h1 className="text-2xl font-bold">{t("checkEmailTitle")}</h1>
        <p className="mt-3 text-sm text-ink-3">{t("checkEmailBody")}</p>
      </div>
    </main>
  );
}
