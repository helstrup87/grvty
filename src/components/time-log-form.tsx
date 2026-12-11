import { getTranslations } from "next-intl/server";
import { SubmitButton } from "@/components/submit-button";
import { logTime } from "@/app/(app)/time/actions";

export async function TimeLogForm({ assignmentId, unit, returnTo }: { assignmentId: string; unit: "HOUR" | "DAY" | "FIXED"; returnTo: string }) {
  const t = await getTranslations("time");
  if (unit === "FIXED") return <p className="text-xs text-ink-4">{t("fixedNote")}</p>;
  return (
    <form action={logTime} className="grid gap-2 sm:grid-cols-[150px_110px_1fr_auto] sm:items-end">
      <input type="hidden" name="assignmentId" value={assignmentId} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <div>
        <span className="label">{t("date")}</span>
        <input type="date" name="date" required defaultValue={new Date().toISOString().slice(0, 10)} className="input h-11 sm:h-[38px]" />
      </div>
      <div>
        <span className="label">{unit === "DAY" ? t("days") : t("hours")}</span>
        <input name="quantity" required inputMode="decimal" defaultValue={unit === "DAY" ? "1" : "7,5"} className="input h-11 sm:h-[38px]" />
      </div>
      <div>
        <span className="label">{t("description")}</span>
        <input name="description" className="input h-11 sm:h-[38px]" />
      </div>
      <SubmitButton className="btn-secondary h-11 sm:h-[38px]">{t("log")}</SubmitButton>
    </form>
  );
}
