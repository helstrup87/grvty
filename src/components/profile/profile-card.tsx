import { getTranslations, getLocale } from "next-intl/server";
import type { Certification, ConsultantProfile } from "@prisma/client";
import { Badge, ProvenanceBadge } from "@/components/ui";
import { sources, weekPattern, WEEKDAYS } from "@/lib/profile";
import { formatMoney } from "@/lib/money";
import { daysSince } from "@/lib/calendar";

export async function ProfileCard({
  profile,
  name,
  anonymous = false,
  reputation,
}: {
  profile: ConsultantProfile & { certifications: Certification[] };
  name: string | null;
  anonymous?: boolean;
  reputation?: { completed: number; avgRating: number | null; ratings: number };
}) {
  const t = await getTranslations("profile");
  const tc = await getTranslations("common");
  const locale = await getLocale();
  const src = sources(profile);
  const labels = { VERIFIED: tc("provenance.VERIFIED"), AI: tc("provenance.AI"), SELF: tc("provenance.SELF") };
  const wp = weekPattern(profile);
  const Row = ({ label, field, children }: { label: string; field?: string; children: React.ReactNode }) => (
    <div className="grid gap-1 border-b border-line py-3 sm:grid-cols-[180px_1fr_auto] sm:gap-4">
      <div className="text-xs uppercase tracking-wider text-ink-3">{label}</div>
      <div className="text-sm text-ink-2">{children}</div>
      <div>{field && <ProvenanceBadge source={src[field]} labels={labels} />}</div>
    </div>
  );
  return (
    <div className="card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">{anonymous ? `${t("anonymousProfile")} · ${profile.anonymousAlias}` : name}</h2>
          <p className="mt-1 text-sm text-ink-3">{profile.headline}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {profile.status === "APPROVED" ? <Badge tone="green">{t("statusApproved")}</Badge> : <Badge tone="amber">{t("statusDraft")}</Badge>}
          {anonymous && <Badge tone="violet">{t("identityHidden")}</Badge>}
        </div>
      </div>
      <div className="mt-4">
        {profile.summary && !anonymous && <Row label={t("summary")} field="summary">{profile.summary}</Row>}
        {profile.yearsExperience != null && (
          <Row label={t("yearsExperience")} field="yearsExperience">
            {profile.yearsExperience} {t("years")}
          </Row>
        )}
        {profile.capabilities.length > 0 && (
          <Row label={t("capabilities")} field="capabilities">
            <div className="flex flex-wrap gap-1.5">
              {profile.capabilities.map((c) => (
                <Badge key={c} tone="violet">{c}</Badge>
              ))}
            </div>
          </Row>
        )}
        {profile.industries.length > 0 && (
          <Row label={t("industries")} field="industries">{profile.industries.join(" · ")}</Row>
        )}
        {profile.responsibilities && <Row label={t("responsibilities")} field="responsibilities">{profile.responsibilities}</Row>}
        {profile.preferredWork && <Row label={t("preferredWork")} field="preferredWork">{profile.preferredWork}</Row>}
        {profile.ambitions && <Row label={t("ambitions")} field="ambitions">{profile.ambitions}</Row>}
        {profile.education && !anonymous && <Row label={t("education")} field="education">{profile.education}</Row>}
        {profile.certifications.length > 0 && (
          <Row label={t("certifications")}>
            <ul className="space-y-1">
              {profile.certifications.map((c) => (
                <li key={c.id} className="flex items-center gap-2">
                  {c.name}
                  {c.issuer && !anonymous ? <span className="text-ink-4">· {c.issuer}</span> : null}
                  {c.verified ? <Badge tone="green">{labels.VERIFIED}</Badge> : <Badge>{labels.SELF}</Badge>}
                </li>
              ))}
            </ul>
          </Row>
        )}
        <Row label={t("availability")} field="weekPattern">
          <div className="flex flex-wrap gap-1.5">
            {WEEKDAYS.map((d) => (
              <span key={d} className="rounded-md border border-line px-2 py-0.5 text-xs">
                {t(`days.${d}`)}: {t(`dayRoles.${wp[d] ?? "FREE"}`)}
              </span>
            ))}
          </div>
          <div className="mt-1 text-xs text-ink-3">
            {profile.availableFrom && `${t("availableFrom")}: ${profile.availableFrom.toLocaleDateString(locale)}`}
            {profile.unavailableMonths.length > 0 &&
              ` · ${t("unavailableMonths")}: ${profile.unavailableMonths.map((m) => t(`months.${m}`)).join(", ")}`}
          </div>
          {profile.calendarConfirmedAt && (
            <div className="mt-1 text-xs text-ink-3">{t("calendarConfirmed", { n: daysSince(profile.calendarConfirmedAt) ?? 0 })}</div>
          )}
        </Row>
        {(profile.dayRate || profile.hourlyRate) && (
          <Row label={t("rates")} field="dayRate">
            {profile.dayRate && `${formatMoney(profile.dayRate, profile.currency, locale)} / ${t("day")}`}
            {profile.dayRate && profile.hourlyRate && " · "}
            {profile.hourlyRate && `${formatMoney(profile.hourlyRate, profile.currency, locale)} / ${t("hour")}`}
          </Row>
        )}
        <Row label={t("terms")}>
          {t(`contract.${profile.contractLength}`)} · {profile.locations.map((l) => t(`locations.${l}`)).join(", ") || "–"} ·{" "}
          {profile.compensation === "CASH_AND_EQUITY"
            ? `${t("cashAndEquity")}${profile.equityDaysPerWeek ? ` (${profile.equityDaysPerWeek} ${t("daysPerWeek")})` : ""}`
            : t("cashOnly")}
        </Row>
        {reputation && (
          <Row label={t("onGrvty")}>
            {t("completedAssignments", { count: reputation.completed })}
            {reputation.avgRating != null && ` · ${t("rating", { rating: reputation.avgRating.toFixed(1), count: reputation.ratings })}`}{" "}
            <Badge tone="green">{t("platformVerified")}</Badge>
          </Row>
        )}
      </div>
    </div>
  );
}
