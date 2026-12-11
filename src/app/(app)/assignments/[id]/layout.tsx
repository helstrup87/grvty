import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { FileDown, MessageSquare, MoreHorizontal } from "lucide-react";
import { canManage, canViewFinance } from "@/lib/assignments";
import { flowFor } from "@/lib/assignment-flow";
import { Badge } from "@/components/ui";
import { TabNav, type TabItem } from "@/components/tab-nav";
import { AssignmentStatusBadge } from "@/components/assignment-bits";
import { LifecycleTimeline } from "@/components/ds/lifecycle-timeline";
import { SubmitButton } from "@/components/submit-button";
import { setAssignmentStatus } from "../actions";
import { loadAssignment } from "@/lib/assignments";
import { requireUser } from "@/lib/session";

export default async function AssignmentLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const { a, access } = await loadAssignment(id, user);
  const t = await getTranslations("assignments");
  const tf = await getTranslations("flow");
  const hiddenClient = access !== "participant" && a.visibility === "CONFIDENTIAL";
  const base = `/assignments/${id}`;
  const client = hiddenClient ? t("confidentialClient") : (a.clientOrg?.name ?? a.clientContactName ?? t("noClientYet"));

  const pills = (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <AssignmentStatusBadge status={a.status} />
      <Badge>{client}</Badge>
      {a.visibility === "CONFIDENTIAL" && <Badge tone="pink">{t("confidential")}</Badge>}
      {a.compensationType !== "CASH" && <Badge tone="amber">{t(`compensation.${a.compensationType}`)}</Badge>}
      {access === "participant" &&
        a.team
          .filter((m) => m.status === "ACCEPTED")
          .map((m) => <Badge key={m.id}>{[m.user.name ?? m.user.email, m.allocation].filter(Boolean).join(" · ")}</Badge>)}
      {a.originator && !hiddenClient && <Badge tone="violet">{tf("broughtBy", { name: a.originator.name ?? a.originator.email })}</Badge>}
    </div>
  );

  if (access !== "participant") {
    return (
      <div>
        <div className="mb-7">
          <Crumb label={t("title")} reference={a.reference} />
          <h1 className="text-[22px] font-extrabold leading-[28px] tracking-[-0.03em] sm:text-[34px] sm:leading-tight sm:tracking-[-0.035em]">{a.title}</h1>
          {pills}
        </div>
        {children}
      </div>
    );
  }

  const { flow } = await flowFor(id);
  const manage = canManage(user, a);
  const finance = canViewFinance(user, a);
  const running = a.status === "ACTIVE" || a.status === "COMPLETED";
  const items: TabItem[] = [
    { href: base, label: tf("tabs.overview"), match: [`${base}/scoping`, `${base}/feedback`] },
    {
      href: a.team.some((m) => m.status !== "REMOVED") ? `${base}/team` : `${base}/matches`,
      label: tf("tabs.team"),
      badge: flow.badges.team,
      match: [`${base}/team`, `${base}/matches`],
      sub: [
        { href: `${base}/team`, label: t("tabs.team") },
        { href: `${base}/matches`, label: t("tabs.matches"), badge: flow.badges.team },
      ],
    },
    {
      href: `${base}/sow`,
      label: tf("tabs.sow"),
      badge: flow.badges.sow,
      match: [`${base}/changes`],
      sub: [
        { href: `${base}/sow`, label: t("tabs.sow") },
        { href: `${base}/changes`, label: t("tabs.changes") },
      ],
    },
    ...(running
      ? [
          {
            href: `${base}/time`,
            label: tf(finance ? "tabs.timeBilling" : "tabs.time"),
            badge: flow.badges.time,
            match: [`${base}/billing`],
            sub: [{ href: `${base}/time`, label: t("tabs.time") }, ...(finance ? [{ href: `${base}/billing`, label: t("tabs.billing") }] : [])],
          },
        ]
      : []),
    { href: `${base}/messages`, label: tf("tabs.messages"), badge: flow.badges.messages },
  ];
  const canClose = manage && a.status === "ACTIVE";
  const canCancel = manage && a.status !== "COMPLETED" && a.status !== "CANCELLED";
  const canEdit = manage && a.status !== "ACTIVE" && a.status !== "COMPLETED" && a.status !== "CANCELLED";

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <Crumb label={t("title")} reference={a.reference} />
          <h1 className="text-[22px] font-extrabold leading-[28px] tracking-[-0.03em] sm:text-[34px] sm:leading-tight sm:tracking-[-0.035em]">{a.title}</h1>
          {pills}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {flow.approvedVersion && (
            <a href={`/api/sow/${flow.approvedVersion.id}/pdf`} className="btn-secondary">
              <FileDown size={16} /> {tf("sowPdf")}
            </a>
          )}
          <Link href={`${base}/messages`} className="btn-secondary">
            <MessageSquare size={16} /> {tf("tabs.messages")}
            {flow.unread ? <span className="rounded-full bg-violet px-1.5 text-[11px] font-bold leading-[18px] text-white">{flow.unread}</span> : null}
          </Link>
          {(canEdit || canClose || canCancel) && (
            <details className="relative">
              <summary className="btn-secondary w-10 cursor-pointer list-none px-0" aria-label={tf("more")}>
                <MoreHorizontal size={18} />
              </summary>
              <div className="absolute right-0 z-30 mt-2 w-60 rounded-2xl border border-line-2 bg-surface-2 p-1.5 shadow-[0_24px_60px_-20px_rgb(0_0_0/0.8)]">
                {canEdit && (
                  <>
                    <Link href={`${base}?edit=1`} className="block rounded-xl px-3 py-2 text-sm text-ink-2 hover:bg-surface-3 hover:text-ink">{tf("editScope")}</Link>
                    <Link href={`${base}/scoping`} className="block rounded-xl px-3 py-2 text-sm text-ink-2 hover:bg-surface-3 hover:text-ink">{t("aiScoping")}</Link>
                  </>
                )}
                {canClose && (
                  <form action={setAssignmentStatus}>
                    <input type="hidden" name="id" value={id} />
                    <input type="hidden" name="status" value="COMPLETED" />
                    <SubmitButton className="block w-full rounded-xl px-3 py-2 text-left text-sm text-ink-2 hover:bg-surface-3 hover:text-ink" confirm={t("confirmComplete")} confirmLabel={t("markCompleted")}>
                      {t("markCompleted")}
                    </SubmitButton>
                  </form>
                )}
                {canCancel && (
                  <form action={setAssignmentStatus} className="mt-1 border-t border-line pt-1">
                    <input type="hidden" name="id" value={id} />
                    <input type="hidden" name="status" value="CANCELLED" />
                    <SubmitButton className="block w-full rounded-xl px-3 py-2 text-left text-sm text-danger hover:bg-danger/10" confirm={t("confirmCancel")} confirmLabel={t("cancelAssignment")} danger>
                      {t("cancelAssignment")}
                    </SubmitButton>
                  </form>
                )}
              </div>
            </details>
          )}
        </div>
      </div>
      {a.status !== "CANCELLED" && (
        <div className="mb-6">
          <LifecycleTimeline index={flow.index} notes={flow.notes} attention={flow.attention} />
        </div>
      )}
      <TabNav base={base} items={items} />
      {children}
    </div>
  );
}

function Crumb({ label, reference }: { label: string; reference: string }) {
  return (
    <div className="mb-2 text-[13px] text-ink-4">
      <Link href="/assignments" className="hover:text-ink">{label}</Link> <span aria-hidden>/</span> <span className="num">{reference}</span>
    </div>
  );
}
