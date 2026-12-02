import { db } from "./db";

/** Finds or creates a message thread and makes sure all given users participate. */
export async function ensureThread(opts: { assignmentId?: string | null; matchId?: string | null; subject?: string; participantIds: string[] }) {
  let thread = await db.thread.findFirst({
    where: opts.matchId ? { matchId: opts.matchId } : { assignmentId: opts.assignmentId ?? undefined, matchId: null },
  });
  if (!thread) {
    thread = await db.thread.create({
      data: { assignmentId: opts.assignmentId ?? null, matchId: opts.matchId ?? null, subject: opts.subject ?? null },
    });
  }
  for (const userId of [...new Set(opts.participantIds)]) {
    await db.threadParticipant.upsert({
      where: { threadId_userId: { threadId: thread.id, userId } },
      update: {},
      create: { threadId: thread.id, userId },
    });
  }
  return thread;
}
