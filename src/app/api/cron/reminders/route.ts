import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { notify, platformAdmins } from "@/lib/notify";

const DAY = 24 * 3600 * 1000;

async function approversFor(clientOrgId: string | null) {
  if (!clientOrgId) return [];
  const ms = await db.membership.findMany({ where: { organizationId: clientOrgId, roles: { hasSome: ["APPROVER", "OWNER"] } } });
  return ms.map((m) => m.userId);
}

/**
 * Approval reminders – never auto-approves. Call daily with: Authorization: Bearer $CRON_SECRET
 * - Submitted time & pending invoice bases: reminder after 3 days, again after 7 days + notify Grvty admins.
 */
export async function GET(req: Request) {
  if (!env.cronSecret || req.headers.get("authorization") !== `Bearer ${env.cronSecret}`) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  const now = Date.now();
  const admins = (await platformAdmins()).map((a) => a.id);
  let reminders = 0;

  const submitted = await db.timeEntry.findMany({
    where: { status: "SUBMITTED", remindersSent: { lt: 2 }, submittedAt: { lt: new Date(now - 3 * DAY) } },
    include: { assignment: true },
  });
  const groups = new Map<string, typeof submitted>();
  for (const e of submitted) groups.set(e.assignmentId, [...(groups.get(e.assignmentId) ?? []), e]);
  for (const [assignmentId, list] of groups) {
    const a = list[0].assignment;
    const oldest = Math.min(...list.map((e) => e.submittedAt!.getTime()));
    const level = now - oldest > 7 * DAY ? 2 : 1;
    if (list.every((e) => e.remindersSent >= level)) continue;
    await notify(await approversFor(a.clientOrgId), "reminder.time", {
      da: { title: `Påmindelse: tid afventer godkendelse (${a.reference})`, body: "Timer godkendes aldrig automatisk." },
      en: { title: `Reminder: time awaiting approval (${a.reference})`, body: "Time is never approved automatically." },
    }, `/assignments/${assignmentId}/time`);
    if (level === 2)
      await notify(admins, "admin.reminder", {
        da: { title: `Tid uden godkendelse i over 7 dage: ${a.reference}` },
        en: { title: `Time unapproved for over 7 days: ${a.reference}` },
      }, `/assignments/${assignmentId}/time`, { email: true });
    await db.timeEntry.updateMany({ where: { id: { in: list.map((e) => e.id) } }, data: { remindersSent: level, lastReminderAt: new Date() } });
    reminders++;
  }

  const bases = await db.invoiceBasis.findMany({
    where: { status: "PENDING_CLIENT_APPROVAL", remindersSent: { lt: 2 }, createdAt: { lt: new Date(now - 3 * DAY) } },
    include: { assignment: true },
  });
  for (const b of bases) {
    const level = now - b.createdAt.getTime() > 7 * DAY ? 2 : 1;
    if (b.remindersSent >= level) continue;
    await notify(await approversFor(b.assignment.clientOrgId), "reminder.basis", {
      da: { title: `Påmindelse: fakturagrundlag ${b.reference} afventer godkendelse` },
      en: { title: `Reminder: invoice basis ${b.reference} awaiting approval` },
    }, `/assignments/${b.assignmentId}/billing`);
    if (level === 2)
      await notify(admins, "admin.reminder", {
        da: { title: `Fakturagrundlag uden godkendelse i over 7 dage: ${b.reference}` },
        en: { title: `Invoice basis unapproved for over 7 days: ${b.reference}` },
      }, "/admin/billing");
    await db.invoiceBasis.update({ where: { id: b.id }, data: { remindersSent: level, lastReminderAt: new Date() } });
    reminders++;
  }
  return NextResponse.json({ reminders });
}
