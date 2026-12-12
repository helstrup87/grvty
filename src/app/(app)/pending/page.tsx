import Link from "next/link";
import { isSeller } from "@/lib/roles";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { PageHeader } from "@/components/ui";

export default async function PendingPage() {
  const user = await requireUser({ allowPending: true });
  if (user.status === "APPROVED") redirect("/dashboard");
  const t = await getTranslations("welcome");
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={t("pendingTitle")} subtitle={t("pendingBody")} />
      {(isSeller(user) || user.profile) && (
        <div className="card">
          <p className="text-sm text-ink-3">{t("pendingConsultant")}</p>
          <Link href="/onboarding" className="btn-primary mt-4">{t("startOnboarding")}</Link>
        </div>
      )}
    </div>
  );
}
