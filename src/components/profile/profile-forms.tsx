import { getTranslations } from "next-intl/server";
import type { ConsultantProfile } from "@prisma/client";
import { saveProfileDetails, saveTerms } from "@/app/(app)/onboarding/actions";
import { SubmitButton } from "@/components/submit-button";
import { ProvenanceBadge } from "@/components/ui";
import { sources, weekPattern, WEEKDAYS, DAY_ROLES } from "@/lib/profile";

export async function ProfileDetailsForm({ profile, name, returnTo }: { profile: ConsultantProfile; name: string; returnTo: string }) {
  const t = await getTranslations("profile");
  const tc = await getTranslations("common");
  const src = sources(profile);
  const labels = { VERIFIED: tc("provenance.VERIFIED"), AI: tc("provenance.AI"), SELF: tc("provenance.SELF") };
  const L = ({ field, children }: { field: string; children: React.ReactNode }) => (
    <div className="mb-1.5 flex items-center justify-between">
      <span className="label mb-0">{children}</span>
      {profile[field as keyof ConsultantProfile] != null && <ProvenanceBadge source={src[field]} labels={labels} />}
    </div>
  );
  return (
    <form action={saveProfileDetails} className="space-y-5">
      <input type="hidden" name="returnTo" value={returnTo} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <span className="label">{t("name")}</span>
          <input name="name" defaultValue={name} className="input" />
        </div>
        <div>
          <L field="yearsExperience">{t("yearsExperience")}</L>
          <input name="yearsExperience" type="number" min={0} max={60} defaultValue={profile.yearsExperience ?? ""} className="input" />
        </div>
      </div>
      <div>
        <L field="headline">{t("headline")}</L>
        <input name="headline" maxLength={120} defaultValue={profile.headline ?? ""} className="input" placeholder={t("headlinePh")} />
      </div>
      <div>
        <L field="summary">{t("summary")}</L>
        <textarea name="summary" rows={4} defaultValue={profile.summary ?? ""} className="input" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <L field="capabilities">{t("capabilities")}</L>
          <textarea name="capabilities" rows={3} defaultValue={profile.capabilities.join(", ")} className="input" placeholder={t("commaHint")} />
        </div>
        <div>
          <L field="industries">{t("industries")}</L>
          <textarea name="industries" rows={3} defaultValue={profile.industries.join(", ")} className="input" placeholder={t("commaHint")} />
        </div>
      </div>
      <div>
        <L field="responsibilities">{t("responsibilities")}</L>
        <textarea name="responsibilities" rows={2} defaultValue={profile.responsibilities ?? ""} className="input" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <L field="preferredWork">{t("preferredWork")}</L>
          <textarea name="preferredWork" rows={3} defaultValue={profile.preferredWork ?? ""} className="input" />
        </div>
        <div>
          <L field="ambitions">{t("ambitions")}</L>
          <textarea name="ambitions" rows={3} defaultValue={profile.ambitions ?? ""} className="input" />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <L field="education">{t("education")}</L>
          <textarea name="education" rows={2} defaultValue={profile.education ?? ""} className="input" />
        </div>
        <div>
          <L field="languages">{t("languages")}</L>
          <input name="languages" defaultValue={profile.languages.join(", ")} className="input" placeholder={t("commaHint")} />
        </div>
      </div>
      <SubmitButton>{tc("save")}</SubmitButton>
    </form>
  );
}

export async function TermsForm({ profile, returnTo }: { profile: ConsultantProfile; returnTo: string }) {
  const t = await getTranslations("profile");
  const tc = await getTranslations("common");
  const wp = weekPattern(profile);
  const months = Array.from({ length: 12 }, (_, i) => i + 1);
  return (
    <form action={saveTerms} className="space-y-6">
      <input type="hidden" name="returnTo" value={returnTo} />
      <div>
        <span className="label">{t("week")}</span>
        <div className="grid grid-cols-5 gap-2">
          {WEEKDAYS.map((d) => (
            <div key={d}>
              <div className="mb-1 text-center text-xs text-ink-3">{t(`days.${d}`)}</div>
              <select name={`day_${d}`} defaultValue={wp[d] ?? "FREE"} className="input px-2 text-xs">
                {DAY_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {t(`dayRoles.${r}`)}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <span className="label">{t("dayRate")} (DKK)</span>
          <input name="dayRate" inputMode="decimal" defaultValue={profile.dayRate?.toString() ?? ""} className="input" />
        </div>
        <div>
          <span className="label">{t("hourlyRate")} (DKK)</span>
          <input name="hourlyRate" inputMode="decimal" defaultValue={profile.hourlyRate?.toString() ?? ""} className="input" />
        </div>
        <div>
          <span className="label">{t("availableFrom")}</span>
          <input name="availableFrom" type="date" defaultValue={profile.availableFrom?.toISOString().slice(0, 10) ?? ""} className="input" />
        </div>
      </div>
      <div>
        <span className="label">{t("unavailableMonths")}</span>
        <div className="flex flex-wrap gap-2">
          {months.map((m) => (
            <label key={m} className="cursor-pointer rounded-full border border-line-2 px-3 py-1 text-xs has-[:checked]:border-pink has-[:checked]:bg-pink/10 has-[:checked]:text-pink">
              <input type="checkbox" name="unavailableMonths" value={m} defaultChecked={profile.unavailableMonths.includes(m)} className="sr-only" />
              {t(`months.${m}`)}
            </label>
          ))}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <span className="label">{t("contractLength")}</span>
          <select name="contractLength" defaultValue={profile.contractLength} className="input">
            {(["UP_TO_3_MONTHS", "FROM_3_TO_6_MONTHS", "OVER_6_MONTHS", "ANY"] as const).map((c) => (
              <option key={c} value={c}>{t(`contract.${c}`)}</option>
            ))}
          </select>
        </div>
        <div>
          <span className="label">{t("location")}</span>
          <div className="flex gap-2">
            {(["REMOTE", "HYBRID", "ON_SITE"] as const).map((l) => (
              <label key={l} className="cursor-pointer rounded-full border border-line-2 px-3 py-2 text-xs has-[:checked]:border-violet has-[:checked]:bg-violet/15 has-[:checked]:text-lilac">
                <input type="checkbox" name="locations" value={l} defaultChecked={profile.locations.includes(l)} className="sr-only" />
                {t(`locations.${l}`)}
              </label>
            ))}
          </div>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <span className="label">{t("compensation")}</span>
          <select name="compensation" defaultValue={profile.compensation} className="input">
            <option value="CASH_ONLY">{t("cashOnly")}</option>
            <option value="CASH_AND_EQUITY">{t("cashAndEquity")}</option>
          </select>
        </div>
        <div>
          <span className="label">{t("equityDays")}</span>
          <input name="equityDaysPerWeek" type="number" min={0} max={5} defaultValue={profile.equityDaysPerWeek ?? ""} className="input" />
        </div>
      </div>
      <p className="text-xs text-ink-4">{t("equityNote")}</p>
      <div>
        <span className="label">{t("visibility")}</span>
        <div className="grid gap-2 sm:grid-cols-3">
          {(["PUBLIC", "MATCHING_ONLY", "ANONYMOUS"] as const).map((v) => (
            <label key={v} className="cursor-pointer rounded-xl border border-line-2 p-3 has-[:checked]:border-violet has-[:checked]:bg-violet/10">
              <input type="radio" name="visibility" value={v} defaultChecked={profile.visibility === v} className="sr-only" />
              <div className="text-sm font-semibold text-ink">{t(`visibilityOptions.${v}`)}</div>
              <div className="mt-1 text-xs text-ink-3">{t(`visibilityDesc.${v}`)}</div>
            </label>
          ))}
        </div>
      </div>
      <SubmitButton>{tc("save")}</SubmitButton>
    </form>
  );
}
