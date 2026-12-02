import Link from "next/link";
import { getTranslations, getFormatter } from "next-intl/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { Card, Empty, PageHeader } from "@/components/ui";

export default async function MessagesPage() {
  const user = await requireUser();
  const t = await getTranslations("messages");
  const format = await getFormatter();
  const parts = await db.threadParticipant.findMany({
    where: { userId: user.id },
    include: {
      thread: {
        include: {
          participants: { include: { user: true } },
          messages: { orderBy: { createdAt: "desc" }, take: 1, include: { sender: true } },
          assignment: true,
        },
      },
    },
    orderBy: { thread: { updatedAt: "desc" } },
  });
  return (
    <div>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      {parts.length === 0 ? (
        <Empty>{t("empty")}</Empty>
      ) : (
        <Card>
          <ul className="divide-y divide-line">
            {parts.map(({ thread, lastReadAt }) => {
              const last = thread.messages[0];
              const unread = last && last.senderId !== user.id && (!lastReadAt || last.createdAt > lastReadAt);
              const others = thread.participants.filter((p) => p.userId !== user.id).map((p) => p.user.name ?? p.user.email);
              return (
                <li key={thread.id}>
                  <Link href={`/messages/${thread.id}`} className="flex items-start justify-between gap-4 py-3 hover:bg-surface-2/40">
                    <div className="min-w-0">
                      <div className={`truncate text-sm ${unread ? "font-semibold text-ink" : "text-ink-2"}`}>
                        {unread && <span className="mr-2 inline-block h-2 w-2 rounded-full bg-cyan" />}
                        {thread.subject ?? others.join(", ")}
                      </div>
                      <div className="truncate text-xs text-ink-4">
                        {others.join(", ")} {last && `· ${last.sender.name ?? last.sender.email}: ${last.body.slice(0, 80)}`}
                      </div>
                    </div>
                    <span className="shrink-0 text-xs text-ink-4">{format.relativeTime(thread.updatedAt)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
