import { getTranslations, getFormatter } from "next-intl/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { Card, Empty, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { markAllRead } from "./actions";

export default async function NotificationsPage() {
  const user = await requireUser({ allowPending: true });
  const t = await getTranslations("notifications");
  const format = await getFormatter();
  const items = await db.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 100 });
  return (
    <div>
      <PageHeader
        title={t("title")}
        actions={
          <form action={markAllRead}>
            <SubmitButton className="btn-secondary">{t("markAllRead")}</SubmitButton>
          </form>
        }
      />
      {items.length === 0 ? (
        <Empty>{t("empty")}</Empty>
      ) : (
        <Card>
          <ul className="divide-y divide-line">
            {items.map((n) => (
              <li key={n.id}>
                <a href={`/notifications/${n.id}`} className="flex items-start justify-between gap-4 py-3 hover:bg-surface-2/40">
                  <div>
                    <div className={`text-sm ${n.readAt ? "text-ink-3" : "font-semibold text-ink"}`}>
                      {!n.readAt && <span className="mr-2 inline-block h-2 w-2 rounded-full bg-cyan" />}
                      {n.title}
                    </div>
                    {n.body && <div className="text-xs text-ink-4">{n.body}</div>}
                  </div>
                  <span className="shrink-0 text-xs text-ink-4">{format.relativeTime(n.createdAt)}</span>
                </a>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
