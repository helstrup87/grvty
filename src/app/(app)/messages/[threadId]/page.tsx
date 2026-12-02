import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { ThreadView } from "@/components/thread-view";

export default async function ThreadPage({ params }: { params: Promise<{ threadId: string }> }) {
  const { threadId } = await params;
  const user = await requireUser();
  const t = await getTranslations("messages");
  const p = await db.threadParticipant.findUnique({ where: { threadId_userId: { threadId, userId: user.id } }, include: { thread: true } });
  if (!p) notFound();
  return (
    <div>
      <Link href="/messages" className="btn-ghost mb-4 px-0">← {t("title")}</Link>
      {p.thread.assignmentId && (
        <Link href={`/assignments/${p.thread.assignmentId}`} className="mb-4 ml-4 inline-block text-xs text-lilac underline">{t("openAssignment")}</Link>
      )}
      <ThreadView threadId={threadId} userId={user.id} returnTo={`/messages/${threadId}`} />
    </div>
  );
}
