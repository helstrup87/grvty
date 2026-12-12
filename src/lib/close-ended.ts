/**
 * Automatisk lukning af opsagte løbende aftaler og timebanker.
 * En aktiv opgave med en slutdato (sat ved opsigelse) lukkes som afsluttet, når slutdatoen er passeret
 * og al tid er godkendt: ingen kladder, afviste eller indsendte poster tilbage. Lukningen må ikke efterlade
 * tid, der ikke kan indsendes, for registrering og indsendelse kræver en aktiv opgave.
 * Godkendelse og fakturagrundlag virker også efter lukning, så sidste måned kan afregnes som normalt.
 *
 * Kører i det daglige job og, indtil jobbet er sat op, når en deltager åbner opgaven.
 */
import { db } from "./db";
import { audit } from "./audit";
import { notify } from "./notify";
import { assignmentAudience } from "./assignments";
import { isPastEnd } from "./ongoing";

export { isPastEnd };

export type CloseResult = "closed" | "open-time" | "not-due";

/** Lukker én opgave, hvis den er klar. Idempotent: kun en opgave, der stadig er aktiv, bliver lukket. */
export async function closeIfEnded(assignmentId: string, now: Date = new Date()): Promise<CloseResult> {
  const a = await db.assignment.findUnique({ where: { id: assignmentId }, include: { team: true } });
  if (!a || a.status !== "ACTIVE" || !isPastEnd(a.endsAt, now)) return "not-due";
  const open = await db.timeEntry.count({ where: { assignmentId, status: { in: ["DRAFT", "REJECTED", "SUBMITTED"] } } });
  if (open > 0) return "open-time";
  const res = await db.assignment.updateMany({ where: { id: assignmentId, status: "ACTIVE" }, data: { status: "COMPLETED", completedAt: now } });
  if (res.count === 0) return "not-due";
  await audit(null, "assignment.auto_completed", "Assignment", assignmentId, { endsAt: a.endsAt!.toISOString().slice(0, 10) });
  await notify(await assignmentAudience(a), "assignment.completed", {
    da: { title: `Opgaven ${a.reference} er afsluttet`, body: "Aftalen er udløbet efter opsigelsen, og al tid er godkendt. Giv gerne feedback på samarbejdet." },
    en: { title: `Assignment ${a.reference} is completed`, body: "The agreement has ended after the notice period, and all time is approved. Please give feedback on the collaboration." },
  }, `/assignments/${assignmentId}/feedback`);
  return "closed";
}

/** Daglig kørsel: alle aktive opgaver med en passeret slutdato. */
export async function closeEndedAgreements(now: Date = new Date()) {
  const due = await db.assignment.findMany({ where: { status: "ACTIVE", endsAt: { not: null, lt: now } }, select: { id: true } });
  const result = { closed: 0, waiting: 0 };
  for (const { id } of due) {
    const r = await closeIfEnded(id, now);
    if (r === "closed") result.closed++;
    else if (r === "open-time") result.waiting++;
  }
  return result;
}
