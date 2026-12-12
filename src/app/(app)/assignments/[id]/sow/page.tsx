import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations, getLocale } from "next-intl/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { approvedSowVersion, canApproveForClient, canManage, currentSowVersion, isTeamMember, loadAssignment } from "@/lib/assignments";
import { DEFAULT_NOTICE_DAYS, isMonthlyFrame, isPastEnd, monthUsageHours, ongoingTermsOf, remainingHours } from "@/lib/ongoing";
import { teamTermsOf } from "@/lib/team-model";
import { sowTexts, type SowContent } from "@/lib/sow";
import { formatMoney, formatNumber, formatPct } from "@/lib/money";
import { Badge, Card, Celebrate, Empty, Notice } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { OngoingUsage } from "@/components/ongoing-usage";
import { approveSow, generateSowDraft, giveNotice, rejectSow, saveSow, submitSow } from "../../sow-actions";

const statusTone = { DRAFT: "neutral", PENDING_APPROVAL: "amber", APPROVED: "green", SUPERSEDED: "neutral" } as const;

export default async function SowPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ edit?: string; error?: string; saved?: string; submitted?: string; approved?: string; cr?: string; notice?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser();
  const { a, access } = await loadAssignment(id, user);
  if (access !== "participant") redirect(`/assignments/${id}`);
  const t = await getTranslations("sow");
  const tc = await getTranslations("common");
  const locale = await getLocale();
  const manage = canManage(user, a);
  const v = currentSowVersion(a);
  const content = v?.content as unknown as SowContent | undefined;
  const tx = sowTexts(v?.locale ?? locale);
  const referrer = v?.referrerId ? await db.user.findUnique({ where: { id: v.referrerId } }) : null;
  const money = (x: unknown) => (x == null || x === "" ? "–" : formatMoney(x as string, a.currency, locale));
  const isOriginator = a.originatorId === user.id;
  const cr = v?.changeRequestId ? await db.changeRequest.findUnique({ where: { id: v.changeRequestId } }) : null;
  const errorKeys = ["team", "pending", "client", "milestones", "ongoing", "lead", "forbidden", "hash", "state"];
  const teamTerms = teamTermsOf(content);
  const leadC = teamTerms.model === "LEAD" ? content?.parties.consultants.find((c) => c.userId === teamTerms.leadUserId) : undefined;
  const approved = approvedSowVersion(a);
  const terms = ongoingTermsOf(approved);
  const usage = terms ? await monthUsageHours(id, new Date()) : 0;
  const noticeBy = a.noticeGivenById ? await db.user.findUnique({ where: { id: a.noticeGivenById } }) : null;
  const canGiveNotice = Boolean(terms) && !a.noticeGivenAt && a.status === "ACTIVE" && (manage || canApproveForClient(user, a) || isTeamMember(user, a, true));
  const fmtDate = (d: Date) => d.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const editTerms = content?.ongoing;

  return (
    <div className="space-y-6">
      {v?.status === "APPROVED" && v.lockedAt && Date.now() - v.lockedAt.getTime() < 7 * 86400000 && (
        <Celebrate title={t("celebrateTitle")}>{t("celebrateBody")}</Celebrate>
      )}
      {sp.saved && <Notice tone="cyan">{tc("saved")}</Notice>}
      {sp.submitted && <Notice tone="cyan">{t("submitted")}</Notice>}
      {sp.approved && <Notice tone="cyan">{t("approvalRecorded")}</Notice>}
      {sp.cr && <Notice tone="cyan">{t("crCreated")}</Notice>}
      {sp.notice && <Notice tone="cyan">{t("ongoing.noticeGiven")}</Notice>}
      {sp.error && <Notice tone="pink">{t(`errors.${errorKeys.includes(sp.error) ? sp.error : "forbidden"}`)}</Notice>}
      <Notice tone="amber">{tx.disclaimer}</Notice>

      {terms && (
        <Card title={terms.hard ? t("timebank.title") : t("ongoing.title")}>
          <div className="grid gap-4 text-sm sm:grid-cols-[1fr_auto] sm:items-end">
            <div>
              <p className="text-ink-3">
                {t(terms.hard ? "timebank.terms" : "ongoing.terms", { cap: formatNumber(terms.capHoursPerMonth ?? 0, locale), days: terms.noticeDays ?? DEFAULT_NOTICE_DAYS })}
              </p>
              {terms.capHoursPerMonth ? (
                <div className="mt-3">
                  <OngoingUsage
                    usage={usage}
                    cap={terms.capHoursPerMonth}
                    locale={locale}
                    hard={terms.hard}
                    labels={{
                      usage: t("ongoing.usage"),
                      hours: t("ongoing.hours"),
                      over: t("ongoing.over"),
                      left: t("timebank.left", { n: formatNumber(remainingHours(usage, terms.capHoursPerMonth), locale) }),
                      full: t("timebank.full"),
                    }}
                  />
                </div>
              ) : null}
              {a.noticeGivenAt && a.endsAt && (
                <p className="mt-3 text-ink">
                  {t("ongoing.terminated", { by: noticeBy?.name ?? noticeBy?.email ?? "–", given: fmtDate(a.noticeGivenAt), ends: fmtDate(a.endsAt) })}
                </p>
              )}
              {a.noticeGivenAt && a.endsAt && a.status === "ACTIVE" && (
                <p className="mt-1 text-xs text-ink-3">{isPastEnd(a.endsAt) ? t("ongoing.waitingClose") : t("ongoing.autoClose")}</p>
              )}
            </div>
            {canGiveNotice && (
              <form action={giveNotice}>
                <input type="hidden" name="id" value={id} />
                <SubmitButton className="btn-ghost" danger confirmTitle={t("ongoing.confirmTitle")} confirm={t("ongoing.confirm", { days: terms.noticeDays ?? DEFAULT_NOTICE_DAYS })}>
                  {t("ongoing.giveNotice")}
                </SubmitButton>
              </form>
            )}
          </div>
        </Card>
      )}

      {!v && (
        <Card title={t("title")}>
          <Empty
            action={
              manage ? (
                <form action={generateSowDraft}>
                  <input type="hidden" name="id" value={id} />
                  <SubmitButton>{t("generate")}</SubmitButton>
                </form>
              ) : null
            }
          >
            {a.team.filter((m) => m.status !== "REMOVED").length === 0 ? t("needTeam") : t("noSow")}
          </Empty>
        </Card>
      )}

      {v && content && (
        <Card
          title={`${t("title")} · v${v.number}${cr ? ` · CR-${String(cr.number).padStart(3, "0")}` : ""}`}
          actions={
            <div className="flex items-center gap-2">
              <Badge tone={statusTone[v.status]}>{t(`status.${v.status}`)}</Badge>
              <a href={`/api/sow/${v.id}/pdf`} className="btn-ghost px-3 py-1 text-xs" target="_blank">PDF</a>
            </div>
          }
        >
          {v.status === "DRAFT" && (manage || isOriginator) && sp.edit ? (
            <form action={saveSow} className="grid gap-4 sm:grid-cols-2">
              <input type="hidden" name="id" value={id} />
              {manage && (
                <>
                  <div className="sm:col-span-2">
                    <span className="label">{t("background")}</span>
                    <textarea name="background" rows={3} defaultValue={content.background} className="input" />
                  </div>
                  <div className="sm:col-span-2">
                    <span className="label">{t("objectives")}</span>
                    <textarea name="objectives" rows={2} defaultValue={content.objectives} className="input" />
                  </div>
                  <div>
                    <span className="label">{t("deliverables")}</span>
                    <textarea name="deliverables" rows={4} defaultValue={content.deliverables.join("\n")} className="input" />
                  </div>
                  <div>
                    <span className="label">{t("milestones")}</span>
                    <textarea
                      name="milestones"
                      rows={4}
                      defaultValue={content.milestones.map((m) => `${m.title} | ${m.amount} | ${m.dueDate ?? ""}`).join("\n")}
                      className="input font-mono text-xs"
                      placeholder={t("milestonesPh")}
                    />
                  </div>
                  <div>
                    <span className="label">{t("startDate")}</span>
                    <input name="startDate" type="date" defaultValue={content.startDate ?? ""} className="input" />
                  </div>
                  <div>
                    <span className="label">{t("durationWeeks")}</span>
                    <input name="durationWeeks" defaultValue={content.durationWeeks ?? ""} className="input" />
                  </div>
                  <div>
                    <span className="label">{t("pricingModel")}</span>
                    <select name="pricingModel" defaultValue={v.pricingModel} className="input">
                      <option value="TIME_AND_MATERIALS">{t("pricing.TIME_AND_MATERIALS")}</option>
                      <option value="FIXED_MILESTONES">{t("pricing.FIXED_MILESTONES")}</option>
                      <option value="ONGOING">{t("pricing.ONGOING")}</option>
                      <option value="TIMEBANK">{t("pricing.TIMEBANK")}</option>
                    </select>
                  </div>
                  {content.parties.consultants.length > 1 && (
                    <div className="grid gap-4 rounded-xl border border-line p-4 sm:col-span-2 sm:grid-cols-2">
                      <div>
                        <span className="label">{t("teamModel")}</span>
                        <select name="teamModel" defaultValue={content.team?.model ?? "INDIVIDUAL"} className="input">
                          <option value="INDIVIDUAL">{t("teamModels.INDIVIDUAL")}</option>
                          <option value="LEAD">{t("teamModels.LEAD")}</option>
                        </select>
                      </div>
                      <div>
                        <span className="label">{t("leadSeller")}</span>
                        <select name="leadUserId" defaultValue={content.team?.leadUserId ?? ""} className="input">
                          <option value="">–</option>
                          {content.parties.consultants.map((c) => (
                            <option key={c.userId} value={c.userId}>{c.name}{c.company ? ` · ${c.company}` : ""}</option>
                          ))}
                        </select>
                      </div>
                      <p className="-mt-2 text-xs text-ink-4 sm:col-span-2">{t("teamModelHint")}</p>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <span className="label">{t("capHours")}</span>
                      <input name="capHours" inputMode="decimal" defaultValue={editTerms?.capHoursPerMonth ?? ""} className="input" placeholder="10" />
                    </div>
                    <div>
                      <span className="label">{t("noticeDays")}</span>
                      <input name="noticeDays" inputMode="numeric" defaultValue={editTerms?.noticeDays ?? DEFAULT_NOTICE_DAYS} className="input" />
                    </div>
                    <p className="col-span-2 -mt-2 text-xs text-ink-4">{t("ongoingHint")}</p>
                  </div>
                  <div>
                    <span className="label">{t("dependencies")}</span>
                    <textarea name="dependencies" rows={3} defaultValue={content.dependencies.join("\n")} className="input" />
                  </div>
                  <div>
                    <span className="label">{t("risks")}</span>
                    <textarea name="risks" rows={3} defaultValue={content.risks.join("\n")} className="input" />
                  </div>
                  <div>
                    <span className="label">{t("respClient")}</span>
                    <textarea name="respClient" rows={3} defaultValue={content.responsibilities.client} className="input" />
                  </div>
                  <div>
                    <span className="label">{t("respConsultant")}</span>
                    <textarea name="respConsultant" rows={3} defaultValue={content.responsibilities.consultant} className="input" />
                  </div>
                  <div className="sm:col-span-2">
                    <span className="label">{t("changeRules")}</span>
                    <textarea name="changeRules" rows={2} defaultValue={content.changeRules} className="input" />
                  </div>
                  <div>
                    <span className="label">{t("confidentiality")}</span>
                    <textarea name="confidentiality" rows={3} defaultValue={content.confidentiality} className="input" />
                  </div>
                  <div>
                    <span className="label">{t("ip")}</span>
                    <textarea name="intellectualProperty" rows={3} defaultValue={content.intellectualProperty} className="input" />
                  </div>
                </>
              )}
              {a.originatorId && (
                <div className="grid gap-4 rounded-xl border border-violet/40 p-4 sm:col-span-2 sm:grid-cols-2">
                  <div className="sm:col-span-2 text-sm text-lilac">{t("referralSection", { name: referrer?.name ?? referrer?.email ?? "" })}</div>
                  <div>
                    <span className="label">{t("referralPct")}</span>
                    <input name="referralPct" defaultValue={v.referralPct?.toString() ?? ""} className="input" />
                  </div>
                  <div>
                    <span className="label">{t("referralMonths")}</span>
                    <input name="referralMonths" defaultValue={v.referralMonths ?? ""} className="input" />
                  </div>
                  <p className="text-xs text-ink-4 sm:col-span-2">{t("referralHint")}</p>
                </div>
              )}
              <div className="flex gap-2 sm:col-span-2">
                <SubmitButton>{tc("save")}</SubmitButton>
                <Link href={`/assignments/${id}/sow`} className="btn-ghost">{tc("cancel")}</Link>
              </div>
            </form>
          ) : (
            <div className="space-y-5 text-sm">
              <section>
                <h3 className="label">{t("parties")}</h3>
                <p>{t("client")}: <strong className="text-ink">{content.parties.client.name}</strong> {content.parties.client.cvr && `(CVR ${content.parties.client.cvr})`}</p>
                <ul className="mt-1 space-y-0.5">
                  {content.parties.consultants.map((c) => (
                    <li key={c.userId}>
                      {t("consultant")}: <strong className="text-ink">{c.name}</strong>
                      {leadC?.userId === c.userId && <> <Badge tone="violet">{t("leadBadge")}</Badge></>}
                      {c.company && ` · ${c.company}`} {c.role && `· ${c.role}`} · {money(c.rate)} / {t(`unit.${c.unit}`)} {c.allocation && `· ${c.allocation}`}
                    </li>
                  ))}
                </ul>
                {content.parties.consultants.length > 1 && (
                  <p className="mt-2 text-xs text-ink-3">
                    {leadC ? t("teamModelLead", { name: leadC.name, company: leadC.company ?? "–" }) : t("teamModelIndividual")}
                  </p>
                )}
              </section>
              <section className="grid gap-5 sm:grid-cols-2">
                <div>
                  <h3 className="label">{t("background")}</h3>
                  <p className="whitespace-pre-wrap">{content.background || "–"}</p>
                </div>
                <div>
                  <h3 className="label">{t("objectives")}</h3>
                  <p className="whitespace-pre-wrap">{content.objectives || "–"}</p>
                </div>
                <div>
                  <h3 className="label">{t("deliverables")}</h3>
                  <ul className="list-disc pl-5">{content.deliverables.map((d) => <li key={d}>{d}</li>)}</ul>
                </div>
                <div>
                  <h3 className="label">{t("timeline")}</h3>
                  <p>{content.startDate ?? "–"} · {content.durationWeeks ?? "–"} {t("weeks")}</p>
                  {content.milestones.length > 0 && (
                    <ul className="mt-1 list-disc pl-5">
                      {content.milestones.map((m) => <li key={m.title}>{m.title} – {money(m.amount)} {m.dueDate && `(${m.dueDate})`}</li>)}
                    </ul>
                  )}
                </div>
                <div>
                  <h3 className="label">{t("commercial")}</h3>
                  <p>{t(`pricing.${v.pricingModel}`)} · {t(`billing.${v.billingCycle}`)}</p>
                  {isMonthlyFrame(v.pricingModel) && (
                    <p>
                      {t(v.pricingModel === "TIMEBANK" ? "timebank.terms" : "ongoing.terms", {
                        cap: content.ongoing?.capHoursPerMonth != null ? formatNumber(content.ongoing.capHoursPerMonth, locale) : "–",
                        days: content.ongoing?.noticeDays ?? "–",
                      })}
                    </p>
                  )}
                  <p>{t("estimate")}: {content.estimate.effortDays ? `${formatNumber(content.estimate.effortDays, locale)} ${t("days")}` : "–"} · {money(content.estimate.budgetMin)} – {money(content.estimate.budgetMax)}</p>
                  <p className="mt-1 text-xs text-ink-3">{tx.feeText(formatPct(v.feeRate, locale))}</p>
                </div>
                <div>
                  <h3 className="label">{t("referral")}</h3>
                  <p className="text-xs">
                    {v.referrerId && v.referralPct && v.referralMonths
                      ? tx.referralText(referrer?.name ?? referrer?.email ?? "", v.referralPct.toString(), v.referralMonths)
                      : tx.noReferral}
                  </p>
                </div>
                <div>
                  <h3 className="label">{t("dependencies")} / {t("risks")}</h3>
                  <ul className="list-disc pl-5">{[...content.dependencies, ...content.risks].map((d) => <li key={d}>{d}</li>)}</ul>
                </div>
                <div>
                  <h3 className="label">{t("changeRules")}</h3>
                  <p className="text-xs">{content.changeRules}</p>
                  {content.changes.map((c) => (
                    <p key={c.number} className="mt-1 text-xs text-lilac">CR-{String(c.number).padStart(3, "0")}: {c.title}</p>
                  ))}
                </div>
              </section>
              {content.compensation.type !== "CASH" && (
                <Notice tone="pink">
                  <strong>{t(`compensation.${content.compensation.type}`)}</strong>
                  {content.compensation.cashSharePct && ` · ${content.compensation.cashSharePct} % ${t("cash")}`}
                  {content.compensation.equityTerms && <> · {content.compensation.equityTerms}</>}
                  <div className="mt-2 text-xs">{tx.equityNote}</div>
                </Notice>
              )}
              {cr && (
                <Notice>
                  <strong>CR-{String(cr.number).padStart(3, "0")}: {cr.title}</strong> – {cr.description}
                  <div className="mt-1 text-xs">
                    {cr.deltaQuantity && `Δ ${t("quantity")}: ${cr.deltaQuantity} `}
                    {cr.deltaBudget && `Δ ${t("budget")}: ${money(cr.deltaBudget)} `}
                    {cr.deltaWeeks && `Δ ${t("weeks")}: ${cr.deltaWeeks}`}
                  </div>
                </Notice>
              )}

              <section>
                <h3 className="label">{t("approvals")}</h3>
                <ul className="space-y-1">
                  {v.approvals.map((ap) => (
                    <li key={ap.id} className="text-xs">
                      ✓ {ap.user.name ?? ap.user.email} ({t(`party.${ap.party}`)}) · {ap.createdAt.toLocaleString(locale)} · {t(`method.${ap.method}`)}
                    </li>
                  ))}
                  {v.approvals.length === 0 && <li className="text-xs text-ink-4">{t("noApprovals")}</li>}
                </ul>
                {v.contentHash && <p className="mt-2 break-all font-mono text-[10px] text-ink-4">SHA-256 {v.contentHash}</p>}
              </section>

              <div className="flex flex-wrap gap-2 border-t border-line pt-4">
                {v.status === "DRAFT" && (manage || isOriginator) && (
                  <Link href={`/assignments/${id}/sow?edit=1`} className="btn-secondary">{tc("edit")}</Link>
                )}
                {v.status === "DRAFT" && manage && (
                  <>
                    <form action={generateSowDraft}>
                      <input type="hidden" name="id" value={id} />
                      <SubmitButton className="btn-ghost">{t("refresh")}</SubmitButton>
                    </form>
                    <form action={submitSow}>
                      <input type="hidden" name="id" value={id} />
                      <SubmitButton>{t("submit")}</SubmitButton>
                    </form>
                  </>
                )}
                {v.status === "PENDING_APPROVAL" && (
                  <>
                    {canApproveForClient(user, a) && !v.approvals.some((x) => x.userId === user.id) && (
                      <form action={approveSow}>
                        <input type="hidden" name="id" value={id} />
                        <input type="hidden" name="versionId" value={v.id} />
                        <input type="hidden" name="hash" value={v.contentHash ?? ""} />
                        <input type="hidden" name="party" value="CLIENT" />
                        <SubmitButton confirm={t("confirmApprove")}>{t("approveAsClient")}</SubmitButton>
                      </form>
                    )}
                    {content.parties.consultants.some((c) => c.userId === user.id) && !v.approvals.some((x) => x.userId === user.id) && (
                      <form action={approveSow}>
                        <input type="hidden" name="id" value={id} />
                        <input type="hidden" name="versionId" value={v.id} />
                        <input type="hidden" name="hash" value={v.contentHash ?? ""} />
                        <input type="hidden" name="party" value="CONSULTANT" />
                        <SubmitButton
                          confirm={
                            leadC && leadC.userId !== user.id
                              ? `${t("confirmApprove")} ${t("confirmLeadModel", { name: leadC.name, company: leadC.company ?? "–" })}`
                              : t("confirmApprove")
                          }
                        >
                          {t("approveAsConsultant")}
                        </SubmitButton>
                      </form>
                    )}
                    {(canApproveForClient(user, a) || manage || content.parties.consultants.some((c) => c.userId === user.id)) && (
                      <form action={rejectSow} className="flex gap-2">
                        <input type="hidden" name="id" value={id} />
                        <input type="hidden" name="versionId" value={v.id} />
                        <input name="reason" placeholder={t("rejectReason")} className="input max-w-xs py-2" />
                        <SubmitButton className="btn-ghost">{t("sendBack")}</SubmitButton>
                      </form>
                    )}
                  </>
                )}
                {v.status === "APPROVED" && manage && a.status !== "COMPLETED" && (
                  <form action={generateSowDraft}>
                    <input type="hidden" name="id" value={id} />
                    <SubmitButton className="btn-ghost">{t("newVersion")}</SubmitButton>
                  </form>
                )}
              </div>
              <p className="text-xs text-ink-4">{t("eSignatureNote")}</p>
            </div>
          )}
        </Card>
      )}

      {a.sow && a.sow.versions.length > 1 && (
        <Card title={t("history")}>
          <ul className="divide-y divide-line text-sm">
            {a.sow.versions.map((x) => (
              <li key={x.id} className="flex items-center justify-between py-2">
                <span>
                  v{x.number} <Badge tone={statusTone[x.status]}>{t(`status.${x.status}`)}</Badge>{" "}
                  <span className="text-xs text-ink-4">{(x.lockedAt ?? x.createdAt).toLocaleDateString(locale)}</span>
                </span>
                <a href={`/api/sow/${x.id}/pdf`} target="_blank" className="text-xs text-lilac underline">PDF</a>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
