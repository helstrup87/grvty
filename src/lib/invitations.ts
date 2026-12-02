import type { AccountType, OrgRole } from "@prisma/client";
import { db } from "./db";
import { env } from "./env";
import { randomToken } from "./crypto";
import { emailLayout, sendEmail } from "./email";

export async function createInvitation(opts: {
  email: string;
  accountType: AccountType;
  invitedById: string;
  inviterName: string;
  organizationId?: string | null;
  organizationName?: string | null;
  roles?: OrgRole[];
  message?: string | null;
  locale: string;
}) {
  const token = randomToken(24);
  const inv = await db.invitation.create({
    data: {
      email: opts.email.toLowerCase(),
      token,
      accountType: opts.accountType,
      invitedById: opts.invitedById,
      organizationId: opts.organizationId ?? null,
      roles: opts.roles ?? [],
      message: opts.message ?? null,
      expiresAt: new Date(Date.now() + 14 * 24 * 3600 * 1000),
    },
  });
  const url = `${env.appUrl}/invite/${token}`;
  const da = opts.locale !== "en";
  const target = opts.organizationName
    ? da
      ? `at blive en del af ${opts.organizationName} på Grvty`
      : `to join ${opts.organizationName} on Grvty`
    : da
      ? "til Grvty – en børs for uafhængige specialister og virksomheder"
      : "to Grvty – an exchange for independent professionals and companies";
  const title = da ? `${opts.inviterName} har inviteret dig` : `${opts.inviterName} has invited you`;
  const body = `<p>${da ? "Du er inviteret" : "You are invited"} ${target}.</p>${
    opts.message ? `<blockquote style="border-left:2px solid #6E3BFF;padding-left:12px;color:#C9BDFF">${opts.message.replace(/</g, "&lt;")}</blockquote>` : ""
  }<p style="font-size:13px;color:rgba(218,221,240,.5)">${da ? "Invitationen udløber om 14 dage." : "The invitation expires in 14 days."}</p>`;
  await sendEmail(opts.email, title, emailLayout(title, body, { label: da ? "Acceptér invitation" : "Accept invitation", url }), `${title}: ${url}`);
  return inv;
}
