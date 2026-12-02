"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { notify } from "@/lib/notify";

export async function sendMessage(formData: FormData) {
  const user = await requireUser();
  const threadId = String(formData.get("threadId"));
  const body = String(formData.get("body") ?? "").trim().slice(0, 8000);
  const returnTo = String(formData.get("returnTo") ?? `/messages/${threadId}`);
  const participant = await db.threadParticipant.findUnique({ where: { threadId_userId: { threadId, userId: user.id } } });
  if (!participant) redirect("/messages");
  if (!body) redirect(returnTo);
  await db.$transaction([
    db.message.create({ data: { threadId, senderId: user.id, body } }),
    db.thread.update({ where: { id: threadId }, data: { updatedAt: new Date() } }),
    db.threadParticipant.update({ where: { id: participant.id }, data: { lastReadAt: new Date() } }),
  ]);
  const thread = await db.thread.findUniqueOrThrow({ where: { id: threadId }, include: { participants: true } });
  const others = thread.participants.filter((p) => p.userId !== user.id);
  // Avoid flooding inboxes: only e-mail if the recipient has no unread message notification for this thread.
  for (const p of others) {
    const pending = await db.notification.findFirst({ where: { userId: p.userId, type: "message", link: `/messages/${threadId}`, readAt: null } });
    await notify(
      p.userId,
      "message",
      {
        da: { title: `Ny besked fra ${user.name ?? user.email}`, body: thread.subject ?? undefined },
        en: { title: `New message from ${user.name ?? user.email}`, body: thread.subject ?? undefined },
      },
      `/messages/${threadId}`,
      { email: !pending },
    );
  }
  redirect(returnTo.startsWith("/") ? returnTo : `/messages/${threadId}`);
}
