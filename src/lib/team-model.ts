/**
 * Teammodel pr. opgave (docs: kunderejser). Står i SoW-indholdet og låses med SoW'en.
 * - INDIVIDUAL (standard): hver sælger er køberens modpart under én fælles SoW, og udbetaling sker pr. sælger.
 * - LEAD: kun den ledende sælger er køberens modpart. Hele beløbet udbetales til den ledende sælgers selskab,
 *   og fordelingen videre sker uden for Grvty. De øvrige sælgere accepterer modellen, når de godkender SoW'en.
 */
import { dec, type Decimal } from "./money";

export type TeamModel = "INDIVIDUAL" | "LEAD";

export interface TeamTerms {
  model: TeamModel;
  leadUserId: string | null;
}

/** Teammodellen fra SoW-indhold. Ældre versioner uden felt er "hver for sig". */
export function teamTermsOf(content: unknown): TeamTerms {
  const team = (content as { team?: Partial<TeamTerms> } | null)?.team;
  if (team?.model === "LEAD" && team.leadUserId) return { model: "LEAD", leadUserId: team.leadUserId };
  return { model: "INDIVIDUAL", leadUserId: null };
}

/** Fejl i valget af ledende sælger, eller null hvis det er gyldigt. */
export function leadProblem(
  terms: TeamTerms,
  consultants: { userId: string; company: string | null }[],
): "missing" | "notOnTeam" | "noCompany" | "tooFew" | null {
  if (terms.model !== "LEAD") return null;
  if (!terms.leadUserId) return "missing";
  if (consultants.length < 2) return "tooFew";
  const lead = consultants.find((c) => c.userId === terms.leadUserId);
  if (!lead) return "notOnTeam";
  if (!lead.company) return "noCompany";
  return null;
}

/** Samler udbetalinger pr. linje til én udbetaling til den ledende sælger. Uden ledende sælger: én pr. linje over 0. */
export function payoutTargets(
  lines: { userId: string; orgId: string | null; amount: Decimal }[],
  lead: { userId: string; orgId: string | null } | null,
): { userId: string; orgId: string | null; amount: Decimal }[] {
  if (!lead) return lines.filter((l) => l.amount.gt(0)).map(({ userId, orgId, amount }) => ({ userId, orgId, amount }));
  const total = lines.reduce((s, l) => s.add(l.amount), dec(0));
  return total.gt(0) ? [{ userId: lead.userId, orgId: lead.orgId, amount: total }] : [];
}
