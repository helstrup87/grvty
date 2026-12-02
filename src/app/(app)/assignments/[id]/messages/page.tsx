import { redirect } from "next/navigation";
import { requireUser } from "@/lib/session";
import { assignmentAudience, loadAssignment } from "@/lib/assignments";
import { ensureThread } from "@/lib/threads";
import { ThreadView } from "@/components/thread-view";

export default async function AssignmentMessages({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const { a, access } = await loadAssignment(id, user);
  if (access !== "participant") redirect(`/assignments/${id}`);
  // One shared thread per assignment: client members, team and originator.
  const audience = await assignmentAudience(a);
  const thread = await ensureThread({ assignmentId: id, subject: `${a.reference} · ${a.title}`, participantIds: [...audience, ...(user.isAdmin ? [] : [user.id])] });
  return <ThreadView threadId={thread.id} userId={user.id} returnTo={`/assignments/${id}/messages`} />;
}
