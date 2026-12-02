import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { Notice, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { submitApplication } from "./actions";

export default async function WelcomePage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser({ allowPending: true });
  if (user.applicationMessage !== null && user.status !== "APPROVED") redirect("/pending");
  const { error } = await searchParams;
  const t = await getTranslations("welcome");
  const tc = await getTranslations("common");
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      {error && <div className="mb-4"><Notice tone="pink">{tc("error")}</Notice></div>}
      <form action={submitApplication} className="card space-y-6">
        <div className="grid gap-3 sm:grid-cols-2">
          {(["CONSULTANT", "CLIENT"] as const).map((type) => (
            <label key={type} className="cursor-pointer rounded-xl border border-line-2 p-4 has-[:checked]:border-violet has-[:checked]:bg-violet/10">
              <input type="radio" name="accountType" value={type} defaultChecked={type === user.accountType} className="sr-only" />
              <div className="font-semibold text-ink">{type === "CONSULTANT" ? t("asConsultant") : t("asClient")}</div>
              <div className="mt-1 text-xs text-ink-3">{type === "CONSULTANT" ? t("asConsultantDesc") : t("asClientDesc")}</div>
            </label>
          ))}
        </div>
        <div>
          <label className="label">{t("name")}</label>
          <input name="name" required defaultValue={user.name ?? ""} className="input" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">{t("companyName")}</label>
            <input name="companyName" className="input" />
          </div>
          <div>
            <label className="label">{t("cvr")}</label>
            <input name="cvr" className="input" />
          </div>
        </div>
        <div>
          <label className="label">{t("message")}</label>
          <textarea name="message" rows={4} className="input" />
        </div>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="acceptTerms" required className="mt-1" />
          <span>
            {t("acceptTerms")} ·{" "}
            <Link href="/legal/TERMS" target="_blank" className="text-lilac underline">TERMS</Link> ·{" "}
            <Link href="/legal/PRIVACY" target="_blank" className="text-lilac underline">PRIVACY</Link>
          </span>
        </label>
        <SubmitButton>{t("apply")}</SubmitButton>
      </form>
    </div>
  );
}
