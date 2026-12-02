"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { isClientMember, loadAssignment } from "@/lib/assignments";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";

export async function giveFeedback(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id"));
  const { a } = await loadAssignment(id, user);
  const subjectId = String(formData.get("subjectId"));
  const rating = Math.round(Number(formData.get("rating")));
  if (a.status !== "COMPLETED" || !isClientMember(user, a) || !a.team.some((t) => t.userId === subjectId && t.status === "ACCEPTED") || !(rating >= 1 && rating <= 5)) {
    redirect(`/assignments/${id}/feedback?error=1`);
  }
  const comment = String(formData.get("comment") ?? "").trim().slice(0, 2000) || null;
  await db.feedback.upsert({
    where: { assignmentId_authorId_subjectId: { assignmentId: id, authorId: user.id, subjectId } },
    update: { rating, comment },
    create: { assignmentId: id, authorId: user.id, subjectId, rating, comment },
  });
  await audit(user.id, "feedback.given", "Assignment", id, { subjectId, rating });
  await notify(subjectId, "feedback.received", {
    da: { title: `Ny kundefeedback: ${rating}/5`, body: a.title },
    en: { title: `New client feedback: ${rating}/5`, body: a.title },
  }, "/profile", { email: false });
  redirect(`/assignments/${id}/feedback?saved=1`);
}
