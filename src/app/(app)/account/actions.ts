"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { deleteFile } from "@/lib/storage";
import { audit } from "@/lib/audit";
import { signOut } from "@/lib/auth";

export async function updateAccount(formData: FormData) {
  const user = await requireUser({ allowPending: true });
  const name = String(formData.get("name") ?? "").trim().slice(0, 120);
  if (name) await db.user.update({ where: { id: user.id }, data: { name } });
  redirect("/account?saved=1");
}

/**
 * GDPR erasure. Personal data is deleted or anonymised. Financial records (invoice bases,
 * payouts, approvals) are kept as required by bookkeeping law, linked to an anonymised user.
 */
export async function deleteAccount(formData: FormData) {
  const user = await requireUser({ allowPending: true });
  if (String(formData.get("confirm") ?? "").trim().toUpperCase() !== "SLET" && String(formData.get("confirm") ?? "").trim().toUpperCase() !== "DELETE") {
    redirect("/account?error=confirm");
  }
  const active = await db.teamMember.count({ where: { userId: user.id, status: "ACCEPTED", assignment: { status: "ACTIVE" } } });
  const pendingPayouts = await db.payout.count({ where: { recipientUserId: user.id, status: "PENDING" } });
  if (active > 0 || pendingPayouts > 0) redirect("/account?error=active");
  const files = await db.storedFile.findMany({ where: { ownerId: user.id } });
  for (const f of files) {
    try {
      await deleteFile(f.key);
    } catch (e) {
      console.error("[gdpr] could not delete file", f.key, e);
    }
  }
  await db.$transaction([
    db.storedFile.deleteMany({ where: { ownerId: user.id } }),
    db.consultantProfile.deleteMany({ where: { userId: user.id } }),
    db.aiConversation.deleteMany({ where: { userId: user.id } }),
    db.notification.deleteMany({ where: { userId: user.id } }),
    db.match.deleteMany({ where: { consultantUserId: user.id, status: { not: "MUTUAL" } } }),
    db.confidentialSearch.updateMany({ where: { ownerId: user.id }, data: { status: "CLOSED", criteria: "[deleted]", publicSummary: "[deleted]", title: "[deleted]" } }),
    db.membership.deleteMany({ where: { userId: user.id } }),
    db.account.deleteMany({ where: { userId: user.id } }),
    db.session.deleteMany({ where: { userId: user.id } }),
    db.user.update({
      where: { id: user.id },
      data: {
        name: null,
        email: `deleted-${user.id}@deleted.grvty.invalid`,
        image: null,
        applicationMessage: null,
        totpSecret: null,
        totpEnabled: false,
        status: "SUSPENDED",
        deletedAt: new Date(),
      },
    }),
  ]);
  await audit(user.id, "account.deleted", "User", user.id);
  await signOut({ redirectTo: "/" });
}
