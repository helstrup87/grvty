/**
 * Assignment lifecycle – the 7 steps of the signature "orbit" (DESIGN.md › Components).
 * Scope → Match → Team → SoW → Aktiv → Tid → Betalt
 */
export const LIFECYCLE = ["SCOPE", "MATCH", "TEAM", "SOW", "ACTIVE", "TIME", "PAID"] as const;
export type LifecycleStep = (typeof LIFECYCLE)[number];

export interface LifecycleInput {
  status: "DRAFT" | "OPEN" | "CONTRACTING" | "ACTIVE" | "COMPLETED" | "CANCELLED";
  scopingApprovedAt: Date | null;
  hasMutualMatch: boolean;
  teamCount: number;
  sowStatus: "NONE" | "DRAFT" | "PENDING_APPROVAL" | "APPROVED";
  hasTime: boolean;
  hasPaidBasis: boolean;
}

/** Index (0-6) of the step the assignment is currently in. */
export function lifecycleIndex(a: LifecycleInput): number {
  if (a.status === "COMPLETED") return a.hasPaidBasis ? 6 : 5;
  if (a.status === "ACTIVE") return a.hasTime ? 5 : 4;
  if (a.sowStatus === "PENDING_APPROVAL" || a.sowStatus === "DRAFT") return 3;
  if (a.teamCount > 0) return a.status === "CONTRACTING" ? 3 : 2;
  if (a.status === "OPEN" || a.hasMutualMatch) return 1;
  return 0;
}
