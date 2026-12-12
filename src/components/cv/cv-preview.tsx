import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import type { ConsultantProfile, ProfileExperience } from "@prisma/client";
import { EyeOff } from "lucide-react";
import { orderedSkills } from "@/lib/cv";
import { weekPattern, WEEKDAYS } from "@/lib/profile";
import { formatMoney } from "@/lib/money";
import { cn } from "@/components/ui";
import { formatPeriod, sortExperiences } from "./role-timeline";

const dayTone: Record<string, string> = {
  CONSULTING: "border-transparent bg-[#4b27c9] text-ink",
  FRACTIONAL: "border-cyan/40 bg-cyan/15 text-ink",
  STARTUP: "border-violet/40 bg-[repeating-linear-gradient(135deg,rgba(110,59,255,.3)_0_5px,rgba(110,59,255,.12)_5px_10px)] text-lilac",
  FREE: "border-dashed border-line-2 text-ink-4",
};

/**
 * Køberens blik på profilen, mens den bygges. Viser kun bekræftede data:
 * AI-udkast og ubekræftede roller er udeladt, præcis som for køberen.
 */
export async function CvPreview({
  profile,
  experiences,
  name,
  anonymous,
  hrefs,
}: {
  profile: ConsultantProfile;
  experiences: ProfileExperience[];
  name: string | null;
  anonymous: boolean;
  hrefs: { visible: string; anon: string };
}) {
  const t = await getTranslations("onboarding.preview");
  const tp = await getTranslations("profile");
  const locale = await getLocale();
  const roles = sortExperiences(experiences.filter((e) => e.confirmed));
  const cases = roles.filter((r) => r.isCase);
  const shown = [...cases, ...roles.filter((r) => !r.isCase)].slice(0, 4);
  const { top, rest } = orderedSkills(profile);
  const wp = weekPattern(profile);
  const initials = (name ?? "?")
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const empty = !profile.headline && roles.length === 0;
  const seg = (on: boolean) => cn("inline-flex h-7 items-center rounded-full px-2.5 text-[11.5px] transition", on ? "bg-surface-3 text-ink shadow-[inset_0_0_0_1px_rgba(110,59,255,0.6)]" : "text-ink-3 hover:text-ink");

  return (
    <aside className="rounded-[18px] border border-line-2 bg-surface p-5 lg:sticky lg:top-6" aria-label={t("title")}>
      <div className="mb-4 flex items-center justify-between gap-3 text-[12px] text-ink-4">
        <span>{t("title")}</span>
        <span className="inline-flex gap-0.5 rounded-full border border-line-2 p-0.5">
          <Link href={hrefs.visible} scroll={false} aria-current={!anonymous ? "true" : undefined} className={seg(!anonymous)}>{t("visible")}</Link>
          <Link href={hrefs.anon} scroll={false} aria-current={anonymous ? "true" : undefined} className={seg(anonymous)}>{t("anon")}</Link>
        </span>
      </div>

      <div className="flex items-center gap-3">
        <span className="grid h-12 w-12 flex-none place-items-center rounded-full bg-gradient-to-br from-violet-tile to-deep font-bold text-ink">
          {anonymous ? <EyeOff size={18} aria-hidden /> : initials}
        </span>
        <div className="min-w-0">
          <b className="block truncate text-[17px] text-ink">{anonymous ? t("anonName", { alias: profile.anonymousAlias }) : name}</b>
          <span className="text-[13px] text-ink-3">{profile.headline}</span>
        </div>
      </div>

      {empty ? (
        <p className="mt-4 text-[13px] text-ink-4">{t("empty")}</p>
      ) : (
        <>
          {profile.summary && !anonymous && <p className="mt-4 border-t border-line pt-3 text-[13px] text-ink-2">{profile.summary}</p>}
          {shown.length > 0 && (
            <div className="mt-4 border-t border-line pt-3">
              <div className="mb-1.5 text-[11.5px] font-semibold text-ink-4">{t("roles")}</div>
              <ul className="space-y-2">
                {await Promise.all(
                  shown.map(async (r) => (
                    <li key={r.id} className="text-[13px]">
                      <span className="font-semibold text-ink">{r.title}</span>
                      {r.isCase && <span className="ml-1.5 rounded-full bg-cyan px-[7px] py-px align-[1px] text-[10.5px] font-bold text-space">{tp("experienceCase")}</span>}
                      <span className="block text-[12px] text-ink-4">
                        {[
                          anonymous ? (profile.industries[0] ? t("client", { industry: profile.industries[0] }) : t("clientHidden")) : r.organisation,
                          await formatPeriod(r, tp("experienceNow")),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                      {r.results[0] && <span className="block text-ink-2">{r.results[0]}</span>}
                    </li>
                  )),
                )}
              </ul>
            </div>
          )}
          {(top.length > 0 || rest.length > 0) && (
            <div className="mt-4 border-t border-line pt-3">
              <div className="mb-1.5 text-[11.5px] font-semibold text-ink-4">{t("skills")}</div>
              <div className="flex flex-wrap gap-1.5">
                {[...top, ...rest].slice(0, 10).map((s) => (
                  <span
                    key={s}
                    className={cn(
                      "inline-flex h-[26px] items-center rounded-full border px-2.5 text-[12px] font-medium text-ink",
                      top.includes(s) ? "border-transparent bg-gradient-to-br from-violet-tile to-deep" : "border-line-2 bg-surface-2",
                    )}
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <div className="mt-4 border-t border-line pt-3">
        <div className="mb-1.5 text-[11.5px] font-semibold text-ink-4">{t("week")}</div>
        <div className="flex gap-1">
          {WEEKDAYS.map((d) => (
            <span key={d} className={cn("grid h-[22px] flex-1 place-items-center rounded-md border text-[9.5px] font-semibold", dayTone[wp[d] ?? "FREE"])} title={tp(`dayRoles.${wp[d] ?? "FREE"}`)}>
              {tp(`days.${d}`)}
            </span>
          ))}
        </div>
      </div>
      <div className="mt-4 flex items-baseline justify-between border-t border-line pt-3">
        <span className="text-[12px] text-ink-4">{t("rate")}</span>
        {profile.dayRate ? <b className="num text-[20px] text-ink">{formatMoney(profile.dayRate, profile.currency, locale)}</b> : <span className="text-[12.5px] text-ink-4">{t("noRate")}</span>}
      </div>
      <p className="mt-3 text-[11.5px] text-ink-4">{t("hidden")}</p>
    </aside>
  );
}
