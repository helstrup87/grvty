"use server";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { acceptLegal } from "@/lib/legal";
import { audit } from "@/lib/audit";
import { linkPendingAssignments } from "@/lib/assignments";
import { notify, platformAdmins } from "@/lib/notify";

export async function acceptInvitation(formData: FormData) {
  const token = String(formData.get("token"));
  const user = await getCurrentUser();
  if (!user) redirect(`/login?callbackUrl=/invite/${token}`);
  const inv = await db.invitation.findUnique({ where: { token }, include: { organization: true } });
  if (!inv || inv.status !== "PENDING" || inv.expiresAt < new Date()) redirect(`/invite/${token}?error=invalid`);
  if (inv.email !== user.email.toLowerCase()) redirect(`/invite/${token}?error=email`);
  if (formData.get("acceptTerms") !== "on") redirect(`/invite/${token}?error=terms`);
  const name = String(formData.get("name") ?? "").trim() || user.name;
  const locale = await getLocale();
  let newOrgId: string | null = null;

  await db.$transaction(async (tx) => {
    if (inv.organizationId) {
      await tx.membership.upsert({
        where: { userId_organizationId: { userId: user.id, organizationId: inv.organizationId } },
        update: { roles: inv.roles },
        create: { userId: user.id, organizationId: inv.organizationId, roles: inv.roles },
      });
      // Colleagues joining an existing, approved organization are approved directly.
      await tx.user.update({
        where: { id: user.id },
        data: {
          name,
          accountType: inv.accountType,
          applicationMessage: user.applicationMessage ?? "",
          invitedById: user.invitedById ?? inv.invitedById,
          ...(user.status !== "APPROVED" ? { status: "APPROVED", approvedAt: new Date(), approvedById: inv.invitedById } : {}),
        },
      });
    } else {
      await tx.user.update({
        where: { id: user.id },
        data: {
          name,
          accountType: inv.accountType,
          invitedById: user.invitedById ?? inv.invitedById,
          applicationMessage: user.applicationMessage ?? (String(formData.get("message") ?? "") || "Invited"),
        },
      });
      if (inv.accountType === "CLIENT" && !user.memberships.some((m) => m.organization.type === "CLIENT")) {
        const companyName = String(formData.get("companyName") ?? "").trim();
        if (companyName) {
          const org = await tx.organization.create({
            data: {
              type: "CLIENT",
              name: companyName,
              cvr: String(formData.get("cvr") ?? "").trim() || null,
              memberships: { create: { userId: user.id, roles: ["OWNER", "MANAGER", "APPROVER", "FINANCE"] } },
            },
          });
          newOrgId = org.id;
        }
      }
    }
    await tx.invitation.update({ where: { id: inv.id }, data: { status: "ACCEPTED", acceptedById: user.id } });
  });
  if (newOrgId) await linkPendingAssignments(user.email, newOrgId);
  await acceptLegal(user.id, ["TERMS", "PRIVACY"], locale);
  await audit(user.id, "invitation.accepted", "Invitation", inv.id);
  await notify(inv.invitedById, "invitation.accepted", {
    da: { title: `${name ?? inv.email} har accepteret din invitation` },
    en: { title: `${name ?? inv.email} accepted your invitation` },
  }, "/invite", { email: false });
  if (!inv.organizationId && user.status !== "APPROVED") {
    const admins = await platformAdmins();
    await notify(admins.map((a) => a.id), "admin.application", {
      da: { title: `Ny inviteret ansøger: ${name ?? inv.email}`, body: "Afventer godkendelse." },
      en: { title: `New invited applicant: ${name ?? inv.email}`, body: "Awaiting approval." },
    }, "/admin/members");
  }
  redirect(inv.accountType === "CONSULTANT" && !inv.organizationId ? "/onboarding" : "/dashboard");
}
