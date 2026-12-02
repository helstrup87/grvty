"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { setFeeRate } from "@/lib/settings";
import { dec } from "@/lib/money";

export async function setMemberStatus(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("id"));
  const status = String(formData.get("status"));
  if (!["APPROVED", "REJECTED", "SUSPENDED"].includes(status)) return;
  if (id === admin.id) return;
  const user = await db.user.update({
    where: { id },
    data: {
      status: status as "APPROVED" | "REJECTED" | "SUSPENDED",
      ...(status === "APPROVED" ? { approvedAt: new Date(), approvedById: admin.id } : {}),
    },
  });
  if (status !== "APPROVED") await db.session.deleteMany({ where: { userId: id } });
  await audit(admin.id, `member.${status.toLowerCase()}`, "User", id);
  if (status === "APPROVED") {
    await notify(user.id, "member.approved", {
      da: { title: "Velkommen til Grvty – du er godkendt", body: "Dit medlemskab er godkendt. Du kan nu bruge hele platformen." },
      en: { title: "Welcome to Grvty – you're approved", body: "Your membership has been approved. You can now use the full platform." },
    }, "/dashboard");
  }
  revalidatePath("/admin/members");
}

export async function toggleAdmin(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("id"));
  if (id === admin.id) return;
  const u = await db.user.findUniqueOrThrow({ where: { id } });
  await db.user.update({ where: { id }, data: { isAdmin: !u.isAdmin } });
  await audit(admin.id, u.isAdmin ? "member.admin_removed" : "member.admin_granted", "User", id);
  revalidatePath("/admin/members");
}

export async function verifyCertification(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("id"));
  const verified = formData.get("verified") === "1";
  const cert = await db.certification.update({
    where: { id },
    data: verified ? { verified: true, verifiedById: admin.id, verifiedAt: new Date() } : { verified: false, verifiedById: null, verifiedAt: null },
    include: { profile: true },
  });
  await audit(admin.id, verified ? "certification.verified" : "certification.unverified", "Certification", id);
  if (verified)
    await notify(cert.profile.userId, "certification.verified", {
      da: { title: `Certificering verificeret: ${cert.name}` },
      en: { title: `Certification verified: ${cert.name}` },
    }, "/profile#certifications", { email: false });
  revalidatePath("/admin/members");
}

export async function updateFeeRate(formData: FormData) {
  const admin = await requireAdmin();
  const pct = dec(String(formData.get("feePct") ?? "3").replace(",", "."));
  if (pct.lt(0) || pct.gt(50)) redirect("/admin/settings?error=1");
  const rate = pct.div(100).toFixed(4);
  await setFeeRate(rate);
  await audit(admin.id, "settings.fee_rate", "PlatformSetting", "feeRate", { rate });
  redirect("/admin/settings?saved=1");
}
