"use server";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { acceptLegal } from "@/lib/legal";
import { audit } from "@/lib/audit";
import { linkPendingAssignments } from "@/lib/assignments";
import { notify, platformAdmins } from "@/lib/notify";

const schema = z.object({
  accountType: z.enum(["CONSULTANT", "CLIENT"]),
  name: z.string().trim().min(2).max(120),
  companyName: z.string().trim().max(160).optional(),
  cvr: z.string().trim().max(20).optional(),
  message: z.string().trim().max(2000).optional(),
  acceptTerms: z.literal("on"),
});

export async function submitApplication(formData: FormData) {
  const user = await requireUser({ allowPending: true });
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/welcome?error=1");
  const d = parsed.data;
  if (d.accountType === "CLIENT" && !d.companyName) redirect("/welcome?error=company");
  const locale = await getLocale();
  let newOrgId: string | null = null;

  await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: {
        name: d.name,
        accountType: d.accountType,
        applicationMessage: d.message ?? "",
        locale,
      },
    });
    if (d.accountType === "CLIENT" && !user.memberships.some((m) => m.organization.type === "CLIENT")) {
      const org = await tx.organization.create({
        data: {
          type: "CLIENT",
          name: d.companyName!,
          cvr: d.cvr || null,
          memberships: { create: { userId: user.id, roles: ["OWNER", "MANAGER", "APPROVER", "FINANCE"] } },
        },
      });
      newOrgId = org.id;
    }
  });
  if (newOrgId) await linkPendingAssignments(user.email, newOrgId);
  await acceptLegal(user.id, ["TERMS", "PRIVACY"], locale);
  await audit(user.id, "user.applied", "User", user.id, { accountType: d.accountType });

  if (user.status !== "APPROVED") {
    const admins = await platformAdmins();
    await notify(
      admins.map((a) => a.id),
      "admin.application",
      {
        da: { title: `Ny ansøgning: ${d.name}`, body: `${d.name} (${user.email}) har ansøgt som ${d.accountType === "CLIENT" ? "virksomhed" : "konsulent"}.` },
        en: { title: `New application: ${d.name}`, body: `${d.name} (${user.email}) applied as ${d.accountType === "CLIENT" ? "company" : "consultant"}.` },
      },
      "/admin/members",
    );
  }
  redirect(d.accountType === "CONSULTANT" ? "/onboarding" : user.status === "APPROVED" ? "/dashboard" : "/pending");
}
