import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/ui";

export default async function AccountClosed() {
  const t = await getTranslations("auth");
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
      <Logo className="mb-8" />
      <div className="card text-sm text-ink-3">{t("accountClosed")}</div>
    </main>
  );
}
