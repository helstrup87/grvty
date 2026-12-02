import type { ConfidentialSearch } from "@prisma/client";
import { db } from "./db";
import { matchableProfiles, rankProfiles } from "./matching";
import { notify } from "./notify";

/**
 * Runs a confidential search agent: ranks (new) approved profiles against the private
 * criteria and creates anonymised matches. Consultants only see the public summary.
 */
export async function runSearchAgent(search: ConfidentialSearch, locale: string) {
  const existing = await db.match.findMany({ where: { searchId: search.id }, select: { consultantUserId: true } });
  const profiles = await matchableProfiles([search.ownerId, ...existing.map((m) => m.consultantUserId)]);
  const need = `${search.criteria}\nCapabilities: ${search.capabilities.join(", ")}`;
  const ranked = await rankProfiles(locale, need, search.capabilities, profiles, 8);
  for (const r of ranked) {
    await db.match.create({
      data: { searchId: search.id, consultantUserId: r.userId, source: "SEARCH", score: r.score, rationale: r.rationale },
    });
    await notify(r.userId, "match.search", {
      da: { title: "Du er matchet i en fortrolig søgning", body: "Din profil passer til en fortrolig mulighed. Se detaljer og meld interesse." },
      en: { title: "You've been matched in a confidential search", body: "Your profile fits a confidential opportunity. See details and express interest." },
    }, "/matches");
  }
  if (ranked.length)
    await notify(search.ownerId, "search.new_matches", {
      da: { title: `Søgeagent: ${ranked.length} nye anonyme matches`, body: search.title },
      en: { title: `Search agent: ${ranked.length} new anonymous matches`, body: search.title },
    }, `/searches/${search.id}`);
  await db.confidentialSearch.update({ where: { id: search.id }, data: { lastRunAt: new Date() } });
  return ranked.length;
}
