import Link from "next/link";
import { getTranslations, getLocale } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { canManage, loadAssignment } from "@/lib/assignments";
import { formatMoney, formatNumber } from "@/lib/money";
import { Badge, Card, Notice } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { publishAssignment, saveScope, setAssignmentStatus } from "../actions";
import { CandidateView } from "./candidate-view";

export default async function AssignmentOverview({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ edit?: string; saved?: string; scoped?: string; error?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser();
  const loaded = await loadAssignment(id, user);
  const { a, access } = loaded;
  if (access !== "participant") return <CandidateView assignmentId={id} />;
  const t = await getTranslations("assignments");
  const tc = await getTranslations("common");
  const locale = await getLocale();
  const manage = canManage(user, a);
  const editing = manage && (sp.edit === "1" || sp.scoped === "1" || (!a.scopingApprovedAt && a.status === "DRAFT" && sp.edit !== "0"));
  const money = (v: unknown) => (v == null ? "–" : formatMoney(v as number, a.currency, locale));

  const List = ({ items }: { items: string[] }) =>
    items.length ? (
      <ul className="list-disc space-y-1 pl-5">{items.map((x) => <li key={x}>{x}</li>)}</ul>
    ) : (
      <span className="text-ink-4">–</span>
    );

  return (
    <div className="space-y-6">
      {sp.saved && <Notice tone="cyan">{tc("saved")}</Notice>}
      {sp.scoped && <Notice>{t("scopedNotice")}</Notice>}
      {sp.error && <Notice tone="pink">{t(`errors.${["scope", "locked", "forbidden"].includes(sp.error) ? sp.error : "generic"}`)}</Notice>}

      {manage && a.status === "DRAFT" && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="text-sm">
              {a.scopingApprovedAt ? (
                <span className="text-emerald-300">✓ {t("scopeApproved")}</span>
              ) : (
                <span className="text-ink-3">{t("scopeNotApproved")}</span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href={`/assignments/${id}/scoping`} className="btn-secondary">{t("aiScoping")}</Link>
              <form action={publishAssignment}>
                <input type="hidden" name="id" value={id} />
                <SubmitButton className="btn-primary" >{t("publish")}</SubmitButton>
              </form>
            </div>
          </div>
        </Card>
      )}

      {editing ? (
        <Card title={t("editScope")}>
          <Notice>{tc("aiPrinciple")}</Notice>
          <form action={saveScope} className="mt-5 grid gap-4 sm:grid-cols-2">
            <input type="hidden" name="id" value={id} />
            <div className="sm:col-span-2">
              <span className="label">{t("fields.title")}</span>
              <input name="title" defaultValue={a.title} className="input" />
            </div>
            <div className="sm:col-span-2">
              <span className="label">{t("fields.description")}</span>
              <textarea name="description" rows={2} defaultValue={a.description ?? ""} className="input" />
            </div>
            <div>
              <span className="label">{t("fields.businessProblem")}</span>
              <textarea name="businessProblem" rows={3} defaultValue={a.businessProblem ?? ""} className="input" />
            </div>
            <div>
              <span className="label">{t("fields.expectedOutcome")}</span>
              <textarea name="expectedOutcome" rows={3} defaultValue={a.expectedOutcome ?? ""} className="input" />
            </div>
            <div>
              <span className="label">{t("fields.deliverables")}</span>
              <textarea name="deliverables" rows={4} defaultValue={a.deliverables.join("\n")} className="input" placeholder={t("onePerLine")} />
            </div>
            <div>
              <span className="label">{t("fields.capabilities")}</span>
              <textarea name="capabilities" rows={4} defaultValue={a.capabilities.join(", ")} className="input" />
            </div>
            <div>
              <span className="label">{t("fields.dependencies")}</span>
              <textarea name="dependencies" rows={3} defaultValue={a.dependencies.join("\n")} className="input" placeholder={t("onePerLine")} />
            </div>
            <div>
              <span className="label">{t("fields.risks")}</span>
              <textarea name="risks" rows={3} defaultValue={a.risks.join("\n")} className="input" placeholder={t("onePerLine")} />
            </div>
            <div className="grid grid-cols-2 gap-4 sm:col-span-2 sm:grid-cols-4">
              <div>
                <span className="label">{t("fields.durationWeeks")}</span>
                <input name="durationWeeks" defaultValue={a.durationWeeks ?? ""} className="input" />
              </div>
              <div>
                <span className="label">{t("fields.effortDays")}</span>
                <input name="effortDays" defaultValue={a.effortDays?.toString() ?? ""} className="input" />
              </div>
              <div>
                <span className="label">{t("fields.budgetMin")}</span>
                <input name="budgetMin" defaultValue={a.budgetMin?.toString() ?? ""} className="input" />
              </div>
              <div>
                <span className="label">{t("fields.budgetMax")}</span>
                <input name="budgetMax" defaultValue={a.budgetMax?.toString() ?? ""} className="input" />
              </div>
              <div>
                <span className="label">{t("fields.contingencyPct")}</span>
                <input name="contingencyPct" defaultValue={a.contingencyPct?.toString() ?? ""} className="input" />
              </div>
              <div>
                <span className="label">{t("fields.startDate")}</span>
                <input name="startDate" type="date" defaultValue={a.startDate?.toISOString().slice(0, 10) ?? ""} className="input" />
              </div>
              <div>
                <span className="label">{t("fields.location")}</span>
                <select name="location" defaultValue={a.location ?? ""} className="input">
                  <option value="">–</option>
                  <option value="REMOTE">Remote</option>
                  <option value="HYBRID">Hybrid</option>
                  <option value="ON_SITE">On-site</option>
                </select>
              </div>
              <div>
                <span className="label">{t("fields.visibility")}</span>
                <select name="visibility" defaultValue={a.visibility} className="input">
                  <option value="OPEN">{t("visibility.OPEN")}</option>
                  <option value="CONFIDENTIAL">{t("visibility.CONFIDENTIAL")}</option>
                </select>
              </div>
            </div>
            <div>
              <span className="label">{t("fields.compensationType")}</span>
              <select name="compensationType" defaultValue={a.compensationType} className="input">
                <option value="CASH">{t("compensation.CASH")}</option>
                <option value="HYBRID">{t("compensation.HYBRID")}</option>
                <option value="EQUITY">{t("compensation.EQUITY")}</option>
              </select>
            </div>
            <div>
              <span className="label">{t("fields.cashSharePct")}</span>
              <input name="cashSharePct" defaultValue={a.cashSharePct?.toString() ?? ""} className="input" />
            </div>
            <div className="sm:col-span-2">
              <span className="label">{t("fields.equityTerms")}</span>
              <textarea name="equityTerms" rows={2} defaultValue={a.equityTerms ?? ""} className="input" />
              <p className="mt-1 text-xs text-ink-4">{t("equityDisclaimer")}</p>
            </div>
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" name="approveScope" defaultChecked={Boolean(a.scopingApprovedAt)} /> {t("approveScopeCheckbox")}
            </label>
            <div className="flex gap-2 sm:col-span-2">
              <SubmitButton>{tc("save")}</SubmitButton>
              <Link href={`/assignments/${id}?edit=0`} className="btn-ghost">{tc("cancel")}</Link>
            </div>
          </form>
        </Card>
      ) : (
        <Card
          title={t("scope")}
          actions={manage && a.status !== "COMPLETED" && a.status !== "ACTIVE" ? <Link href={`/assignments/${id}?edit=1`} className="btn-ghost">{tc("edit")}</Link> : null}
        >
          <dl className="grid gap-5 text-sm sm:grid-cols-2">
            <div className="sm:col-span-2">
              <dt className="label">{t("fields.description")}</dt>
              <dd className="whitespace-pre-wrap">{a.description ?? "–"}</dd>
            </div>
            <div>
              <dt className="label">{t("fields.businessProblem")}</dt>
              <dd className="whitespace-pre-wrap">{a.businessProblem ?? "–"}</dd>
            </div>
            <div>
              <dt className="label">{t("fields.expectedOutcome")}</dt>
              <dd className="whitespace-pre-wrap">{a.expectedOutcome ?? "–"}</dd>
            </div>
            <div>
              <dt className="label">{t("fields.deliverables")}</dt>
              <dd><List items={a.deliverables} /></dd>
            </div>
            <div>
              <dt className="label">{t("fields.capabilities")}</dt>
              <dd className="flex flex-wrap gap-1.5">{a.capabilities.map((c) => <Badge key={c} tone="violet">{c}</Badge>)}</dd>
            </div>
            <div>
              <dt className="label">{t("fields.dependencies")}</dt>
              <dd><List items={a.dependencies} /></dd>
            </div>
            <div>
              <dt className="label">{t("fields.risks")}</dt>
              <dd><List items={a.risks} /></dd>
            </div>
            <div>
              <dt className="label">{t("estimate")}</dt>
              <dd>
                {a.durationWeeks ? `${a.durationWeeks} ${t("weeks")}` : "–"} · {a.effortDays ? `≈ ${formatNumber(a.effortDays, locale)} ${t("days")}` : "–"}
              </dd>
            </div>
            <div>
              <dt className="label">{t("budget")}</dt>
              <dd>
                {money(a.budgetMin)} – {money(a.budgetMax)} {a.contingencyPct ? `(${t("inclContingency", { pct: a.contingencyPct.toString() })})` : ""}
              </dd>
            </div>
          </dl>
          <p className="mt-5 text-xs text-ink-4">{t("aiDisclaimer")}</p>
        </Card>
      )}

      {manage && (
        <div className="flex flex-wrap gap-2">
          {a.status === "ACTIVE" && (
            <form action={setAssignmentStatus}>
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="status" value="COMPLETED" />
              <SubmitButton className="btn-secondary" confirm={t("confirmComplete")}>{t("markCompleted")}</SubmitButton>
            </form>
          )}
          {a.status !== "COMPLETED" && a.status !== "CANCELLED" && (
            <form action={setAssignmentStatus}>
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="status" value="CANCELLED" />
              <SubmitButton className="btn-ghost" confirm={t("confirmCancel")}>{t("cancelAssignment")}</SubmitButton>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
