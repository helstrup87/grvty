import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { isClientMember, loadAssignment } from "@/lib/assignments";
import { Card, Empty, Notice } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { giveFeedback } from "../../feedback-actions";

export default async function FeedbackPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser();
  const { a, access } = await loadAssignment(id, user);
  if (access !== "participant") redirect(`/assignments/${id}`);
  const t = await getTranslations("feedback");
  const tc = await getTranslations("common");
  const feedback = await db.feedback.findMany({ where: { assignmentId: id }, include: { author: true, subject: true } });
  const team = a.team.filter((m) => m.status === "ACCEPTED");
  const client = isClientMember(user, a);
  return (
    <div className="space-y-6">
      {sp.saved && <Notice tone="cyan">{tc("saved")}</Notice>}
      {sp.error && <Notice tone="pink">{tc("error")}</Notice>}
      {a.status !== "COMPLETED" && <Notice>{t("afterCompletion")}</Notice>}
      {client && a.status === "COMPLETED" && (
        <Card title={t("give")}>
          <div className="space-y-5">
            {team.map((m) => {
              const existing = feedback.find((f) => f.subjectId === m.userId && f.authorId === user.id);
              return (
                <form key={m.id} action={giveFeedback} className="grid gap-3 rounded-xl border border-line p-4 sm:grid-cols-[1fr_140px]">
                  <input type="hidden" name="id" value={id} />
                  <input type="hidden" name="subjectId" value={m.userId} />
                  <div className="font-semibold text-ink sm:col-span-2">{m.user.name ?? m.user.email}</div>
                  <textarea name="comment" rows={2} defaultValue={existing?.comment ?? ""} placeholder={t("comment")} className="input" />
                  <div className="space-y-2">
                    <select name="rating" defaultValue={existing?.rating ?? 5} className="input">
                      {[5, 4, 3, 2, 1].map((r) => <option key={r} value={r}>{"★".repeat(r)} {r}/5</option>)}
                    </select>
                    <SubmitButton className="btn-primary w-full">{existing ? t("update") : t("submit")}</SubmitButton>
                  </div>
                </form>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-ink-4">{t("note")}</p>
        </Card>
      )}
      <Card title={t("given")}>
        {feedback.length === 0 ? (
          <Empty>{t("none")}</Empty>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {feedback.map((f) => (
              <li key={f.id} className="py-3">
                <div className="text-ink">{f.subject.name ?? f.subject.email} · {"★".repeat(f.rating)} <span className="text-ink-4">({f.rating}/5)</span></div>
                {f.comment && <p className="mt-1 text-ink-3">“{f.comment}” – {f.author.name ?? f.author.email}</p>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
