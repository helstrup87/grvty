"use server";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import type { OrgRole } from "@prisma/client";
import { db } from "@/lib/db";
import { hasOrgRole, requireUser } from "@/lib/session";
import { createInvitation } from "@/lib/invitations";
import { audit } from "@/lib/audit";

const ROLES: OrgRole[] = ["OWNER", "MANAGER", "APPROVER", "FINANCE"];

function orgFields(formData: FormData) {
  const s = (k: string) => String(formData.get(k) ?? "").trim() || null;
  return {
    name: s("name") ?? "—",
    cvr: s("cvr"),
    vatNumber: s("vatNumber"),
    address: s("address"),
    postalCode: s("postalCode"),
    city: s("city"),
    country: s("country") ?? "DK",
    billingEmail: s("billingEmail"),
    payoutReference: s("payoutReference"),
    vatRegistered: formData.get("vatRegistered") === "on",
  };
}

export async function createOrganization(formData: FormData) {
  const user = await requireUser();
  // Typen vælges i formularen: en sælger kan oprette en køberorganisation og omvendt (én konto, begge roller).
  const picked = formData.get("type");
  const type = picked === "CLIENT" || picked === "SUPPLIER" ? picked : user.accountType === "CLIENT" ? "CLIENT" : "SUPPLIER";
  const org = await db.organization.create({
    data: { type, ...orgFields(formData), memberships: { create: { userId: user.id, roles: ["OWNER"] } } },
  });
  await audit(user.id, "organization.created", "Organization", org.id);
  redirect(`/organization?org=${org.id}`);
}

export async function updateOrganization(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id"));
  if (!hasOrgRole(user, id, "OWNER")) redirect("/organization?error=forbidden");
  await db.organization.update({ where: { id }, data: orgFields(formData) });
  await audit(user.id, "organization.updated", "Organization", id);
  redirect(`/organization?org=${id}&saved=1`);
}

export async function inviteColleague(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id"));
  if (!hasOrgRole(user, id, "OWNER")) redirect("/organization?error=forbidden");
  const org = await db.organization.findUniqueOrThrow({ where: { id } });
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const roles = formData.getAll("roles").map(String).filter((r): r is OrgRole => ROLES.includes(r as OrgRole));
  if (!email.includes("@") || roles.length === 0) redirect(`/organization?org=${id}&error=invite`);
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    await db.membership.upsert({
      where: { userId_organizationId: { userId: existing.id, organizationId: id } },
      update: { roles },
      create: { userId: existing.id, organizationId: id, roles },
    });
  } else {
    await createInvitation({
      email,
      accountType: org.type === "CLIENT" ? "CLIENT" : "CONSULTANT",
      invitedById: user.id,
      inviterName: user.name ?? user.email,
      organizationId: id,
      organizationName: org.name,
      roles,
      locale: await getLocale(),
    });
  }
  await audit(user.id, "organization.member_invited", "Organization", id, { email, roles });
  redirect(`/organization?org=${id}&invited=1`);
}

export async function updateMemberRoles(formData: FormData) {
  const user = await requireUser();
  const membershipId = String(formData.get("membershipId"));
  const m = await db.membership.findUniqueOrThrow({ where: { id: membershipId } });
  if (!hasOrgRole(user, m.organizationId, "OWNER")) redirect("/organization?error=forbidden");
  const roles = formData.getAll("roles").map(String).filter((r): r is OrgRole => ROLES.includes(r as OrgRole));
  if (formData.get("remove") === "1") {
    if (m.userId === user.id) redirect(`/organization?org=${m.organizationId}&error=self`);
    await db.membership.delete({ where: { id: membershipId } });
  } else {
    // Never leave an organization without an owner.
    if (!roles.includes("OWNER")) {
      const owners = await db.membership.count({ where: { organizationId: m.organizationId, roles: { has: "OWNER" }, id: { not: m.id } } });
      if (owners === 0) redirect(`/organization?org=${m.organizationId}&error=owner`);
    }
    await db.membership.update({ where: { id: membershipId }, data: { roles } });
  }
  await audit(user.id, "organization.roles_changed", "Membership", membershipId, { roles });
  redirect(`/organization?org=${m.organizationId}&saved=1`);
}
