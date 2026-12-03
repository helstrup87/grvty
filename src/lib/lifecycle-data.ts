import { db } from "./db";
import { lifecycleIndex } from "./lifecycle";

/** Lifecycle step index for a set of assignments (one query per relation). */
export async function lifecycleFor(ids: string[]) {
  if (ids.length === 0) return new Map<string, number>();
  const [assignments, mutual, versions, time, paid] = await Promise.all([
    db.assignment.findMany({
      where: { id: { in: ids } },
      select: { id: true, status: true, scopingApprovedAt: true, _count: { select: { team: { where: { status: { not: "REMOVED" } } } } } },
    }),
    db.match.groupBy({ by: ["assignmentId"], where: { assignmentId: { in: ids }, status: "MUTUAL" }, _count: true }),
    db.sowVersion.findMany({ where: { sow: { assignmentId: { in: ids } } }, select: { status: true, sow: { select: { assignmentId: true } } }, orderBy: { number: "desc" } }),
    db.timeEntry.groupBy({ by: ["assignmentId"], where: { assignmentId: { in: ids } }, _count: true }),
    db.invoiceBasis.groupBy({ by: ["assignmentId"], where: { assignmentId: { in: ids }, status: { in: ["PAID", "SETTLED"] } }, _count: true }),
  ]);
  const sowStatus = new Map<string, "DRAFT" | "PENDING_APPROVAL" | "APPROVED">();
  for (const v of versions) {
    const id = v.sow.assignmentId;
    if (!sowStatus.has(id) && v.status !== "SUPERSEDED") sowStatus.set(id, v.status as "DRAFT" | "PENDING_APPROVAL" | "APPROVED");
  }
  const out = new Map<string, number>();
  for (const a of assignments) {
    out.set(
      a.id,
      lifecycleIndex({
        status: a.status,
        scopingApprovedAt: a.scopingApprovedAt,
        hasMutualMatch: mutual.some((m) => m.assignmentId === a.id),
        teamCount: a._count.team,
        sowStatus: sowStatus.get(a.id) ?? "NONE",
        hasTime: time.some((x) => x.assignmentId === a.id),
        hasPaidBasis: paid.some((x) => x.assignmentId === a.id),
      }),
    );
  }
  return out;
}
