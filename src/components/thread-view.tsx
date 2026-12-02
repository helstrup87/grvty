import { getTranslations, getLocale } from "next-intl/server";
import { db } from "@/lib/db";
import { Card } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { sendMessage } from "@/app/(app)/messages/actions";

export async function ThreadView({ threadId, userId, returnTo }: { threadId: string; userId: string; returnTo: string }) {
  const t = await getTranslations("messages");
  const locale = await getLocale();
  const thread = await db.thread.findUniqueOrThrow({
    where: { id: threadId },
    include: { participants: { include: { user: true } }, messages: { include: { sender: true }, orderBy: { createdAt: "asc" }, take: 500 } },
  });
  await db.threadParticipant.updateMany({ where: { threadId, userId }, data: { lastReadAt: new Date() } });
  await db.notification.updateMany({ where: { userId, link: `/messages/${threadId}`, readAt: null }, data: { readAt: new Date() } });
  return (
    <Card title={thread.subject ?? t("thread")}>
      <p className="mb-4 text-xs text-ink-4">
        {t("participants")}: {thread.participants.map((p) => p.user.name ?? p.user.email).join(", ")}
      </p>
      <div className="max-h-[560px] space-y-3 overflow-y-auto rounded-xl border border-line bg-space/50 p-4">
        {thread.messages.length === 0 && <p className="text-center text-sm text-ink-4">{t("noMessages")}</p>}
        {thread.messages.map((m) => (
          <div key={m.id} className={`flex ${m.senderId === userId ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${m.senderId === userId ? "bg-violet/25 text-ink" : "border border-line bg-surface-2"}`}>
              <div className="mb-1 text-[10px] text-ink-4">
                {m.sender.name ?? m.sender.email} · {m.createdAt.toLocaleString(locale)}
              </div>
              <div className="whitespace-pre-wrap">{m.body}</div>
            </div>
          </div>
        ))}
      </div>
      <form action={sendMessage} className="mt-4 flex gap-2">
        <input type="hidden" name="threadId" value={threadId} />
        <input type="hidden" name="returnTo" value={returnTo} />
        <textarea name="body" rows={2} required className="input" placeholder={t("placeholder")} />
        <SubmitButton className="btn-primary self-end">{t("send")}</SubmitButton>
      </form>
      <p className="mt-2 text-xs text-ink-4">{t("auditNote")}</p>
    </Card>
  );
}
