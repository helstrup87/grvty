import { db } from "./db";
import { env } from "./env";
import { emailLayout, sendEmail } from "./email";

/**
 * Creates an in-app notification and sends an e-mail. Texts are bilingual-aware:
 * pass { da, en } and the user's preferred language is used.
 */
export async function notify(
  userIds: string | string[],
  type: string,
  text: { da: { title: string; body?: string }; en: { title: string; body?: string } },
  link?: string,
  opts: { email?: boolean } = { email: true },
) {
  const ids = [...new Set(Array.isArray(userIds) ? userIds : [userIds])];
  if (ids.length === 0) return;
  const users = await db.user.findMany({ where: { id: { in: ids }, deletedAt: null } });
  for (const u of users) {
    const t = u.locale === "en" ? text.en : text.da;
    const n = await db.notification.create({
      data: { userId: u.id, type, title: t.title, body: t.body, link },
    });
    if (opts.email !== false) {
      const url = link ? `${env.appUrl}${link}` : `${env.appUrl}/dashboard`;
      const ok = await sendEmail(
        u.email,
        t.title,
        emailLayout(t.title, `<p>${t.body ?? ""}</p>`, { label: u.locale === "en" ? "Open Grvty" : "Åbn Grvty", url }),
      );
      if (ok) await db.notification.update({ where: { id: n.id }, data: { emailSentAt: new Date() } });
    }
  }
}

export async function platformAdmins() {
  return db.user.findMany({ where: { isAdmin: true, deletedAt: null }, select: { id: true } });
}
