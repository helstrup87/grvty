import Link from "next/link";
import { getTranslations, getLocale } from "next-intl/server";
import { Briefcase, UserRound, Coins } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { myAssignmentsWhere } from "@/lib/assignments";
import { formatMoney } from "@/lib/money";
import { Badge, Card, Empty, PageHeader } from "@/components/ui";
import { AssignmentStatusBadge } from "@/components/assignment-bits";

/** Global search (⌘K). Only returns what the user is allowed to see. */
export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireUser();
  const t = await getTranslations("search");
  const locale = await getLocale();
  const q = ((await searchParams).q ?? "").trim().slice(0, 100);
  const financeOrgIds = user.memberships.filter((m) => m.roles.some((r) => ["OWNER", "FINANCE", "APPROVER"].includes(r))).map((m) => m.organizationId);
  const [assignments, people, bases] = q
    ? await Promise.all([
        db.assignment.findMany({
          where: {
            AND: [
              user.isAdmin ? {} : { OR: [myAssignmentsWhere(user), { status: "OPEN", visibility: "OPEN" }] },
              { OR: [{ title: { contains: q, mode: "insensitive" } }, { reference: { contains: q, mode: "insensitive" } }, { capabilities: { has: q } }] },
            ],
          },
          include: { clientOrg: true },
          take: 10,
        }),
        db.user.findMany({
          where: {
            deletedAt: null,
            status: "APPROVED",
            OR: [{ name: { contains: q, mode: "insensitive" } }, { profile: { headline: { contains: q, mode: "insensitive" } } }, { profile: { capabilities: { has: q } } }],
            ...(user.isAdmin ? {} : { profile: { status: "APPROVED", visibility: "PUBLIC" } }),
          },
          include: { profile: true },
          take: 10,
        }),
        db.invoiceBasis.findMany({
          where: {
            reference: { contains: q, mode: "insensitive" },
            ...(user.isAdmin
              ? {}
              : { OR: [{ assignment: { clientOrgId: { in: financeOrgIds } } }, { assignment: { team: { some: { userId: user.id } } } }] }),
          },
          include: { assignment: true },
          take: 10,
        }),
      ])
    : [[], [], []];
  const none = q && assignments.length + people.length + bases.length === 0;
  return (
    <div className="space-y-5">
      <PageHeader title={t("title")} keyword={q ? `“${q}”` : undefined} />
      <form className="flex gap-2">
        <input name="q" defaultValue={q} placeholder={t("placeholder")} className="input max-w-md" autoFocus />
        <button className="btn-secondary">{t("search")}</button>
      </form>
      {none && <Empty title={t("noResults")}>{t("noResultsHint")}</Empty>}
      {assignments.length > 0 && (
        <Card title={t("assignments")}>
          <ul className="divide-y divide-line">
            {assignments.map((a) => (
              <li key={a.id}>
                <Link href={`/assignments/${a.id}`} className="flex items-center gap-3 py-3 hover:text-ink">
                  <Briefcase size={17} strokeWidth={1.7} className="text-lilac" />
                  <span className="font-semibold text-ink">{a.title}</span>
                  <span className="text-xs text-ink-4">{a.reference} · {a.clientOrg?.name ?? "–"}</span>
                  <span className="ml-auto"><AssignmentStatusBadge status={a.status} /></span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {people.length > 0 && (
        <Card title={t("people")}>
          <ul className="divide-y divide-line">
            {people.map((p) => (
              <li key={p.id}>
                <Link href={`/consultants/${p.id}`} className="flex items-center gap-3 py-3">
                  <UserRound size={17} strokeWidth={1.7} className="text-ice" />
                  <span className="font-semibold text-ink">{p.name ?? p.email}</span>
                  <span className="text-xs text-ink-4">{p.profile?.headline}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {bases.length > 0 && (
        <Card title={t("bases")}>
          <ul className="divide-y divide-line">
            {bases.map((b) => (
              <li key={b.id}>
                <Link href={`/assignments/${b.assignmentId}/billing`} className="flex items-center gap-3 py-3">
                  <Coins size={17} strokeWidth={1.7} className="text-lilac" />
                  <span className="font-semibold text-ink">{b.reference}</span>
                  <span className="text-xs text-ink-4">{b.assignment.title}</span>
                  <span className="num ml-auto text-ink">{formatMoney(b.clientTotal, b.currency, locale)}</span>
                  <Badge>{b.status}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
