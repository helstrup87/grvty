import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { requireUser } from "@/lib/session";
import { canManage, loadAssignment } from "@/lib/assignments";
import type { ChatTurn } from "@/lib/ai";
import { Card, Notice } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { AiChat } from "@/components/ai-chat";
import { scopingFinish, scopingReset, scopingSend } from "../../actions";

export default async function ScopingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const { error } = await searchParams;
  const user = await requireUser();
  const { a, access } = await loadAssignment(id, user);
  if (access !== "participant") redirect(`/assignments/${id}`);
  const t = await getTranslations("scoping");
  const tc = await getTranslations("common");
  const manage = canManage(user, a);
  const convo = await db.aiConversation.findFirst({
    where: { assignmentId: id, kind: "SCOPING_INTERVIEW" },
    orderBy: { createdAt: "desc" },
  });
  const errors: Record<string, string> = {
    "ai-disabled": tc("aiDisabled"),
    "ai-refused": t("aiRefused"),
    "ai-failed": t("aiFailed"),
    short: t("short"),
  };
  const send = scopingSend.bind(null, id);
  return (
    <div className="space-y-6">
      <Card title={t("title")}>
        <p className="mb-4 text-sm text-ink-3">{t("body")}</p>
        {!env.aiEnabled && <div className="mb-4"><Notice tone="amber">{tc("aiDisabled")}</Notice></div>}
        {error && <div className="mb-4"><Notice tone="pink">{errors[error] ?? tc("error")}</Notice></div>}
        {manage ? (
          <>
            <AiChat
              initial={(convo?.status === "ACTIVE" ? (convo.messages as ChatTurn[]) : []) ?? []}
              send={send}
              autoStart={env.aiEnabled}
              labels={{
                placeholder: t("placeholder"),
                send: tc("send"),
                you: t("you"),
                ai: t("assistant"),
                thinking: t("thinking"),
                start: t("start"),
                errors,
              }}
            />
            <div className="mt-4 flex flex-wrap gap-3">
              <form action={scopingFinish}>
                <input type="hidden" name="id" value={id} />
                <SubmitButton pendingLabel={t("creating")}>{t("finish")}</SubmitButton>
              </form>
              <form action={scopingReset}>
                <input type="hidden" name="id" value={id} />
                <SubmitButton className="btn-ghost">{t("reset")}</SubmitButton>
              </form>
            </div>
          </>
        ) : (
          <Notice>{t("readOnly")}</Notice>
        )}
        <p className="mt-4 text-xs text-ink-4">{t("disclaimer")}</p>
      </Card>
      {convo?.status === "COMPLETED" && Boolean(convo.result) && (
        <Card title={t("lastResult")}>
          <p className="whitespace-pre-wrap text-sm text-ink-3">{(convo.result as { rationale?: string }).rationale}</p>
        </Card>
      )}
    </div>
  );
}
