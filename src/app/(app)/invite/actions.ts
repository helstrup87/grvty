"use server";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { createInvitation } from "@/lib/invitations";
import { audit } from "@/lib/audit";

const schema = z.object({
  email: z.email(),
  accountType: z.enum(["CONSULTANT", "CLIENT"]),
  message: z.string().max(1000).optional(),
});

export async function sendPlatformInvitation(formData: FormData) {
  const user = await requireUser();
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/invite?error=1");
  const existing = await db.user.findUnique({ where: { email: parsed.data.email.toLowerCase() } });
  if (existing) redirect("/invite?error=exists");
  const inv = await createInvitation({
    email: parsed.data.email,
    accountType: parsed.data.accountType,
    invitedById: user.id,
    inviterName: user.name ?? user.email,
    message: parsed.data.message,
    locale: await getLocale(),
  });
  await audit(user.id, "invitation.sent", "Invitation", inv.id, { email: inv.email });
  redirect("/invite?sent=1");
}

export async function revokeInvitation(formData: FormData) {
  const user = await requireUser();
  await db.invitation.updateMany({
    where: { id: String(formData.get("id")), invitedById: user.id, status: "PENDING" },
    data: { status: "REVOKED" },
  });
  redirect("/invite");
}
