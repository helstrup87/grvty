import crypto from "node:crypto";
import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { consultantCalendar, dateKey } from "@/lib/calendar";
import { buildIcs, feedEvents, type FeedDay } from "@/lib/ics";

/** Så mange uger frem viser abonnementet. */
const WEEKS = 26;

/**
 * Kalender-abonnement: GET /api/calendar/<token>.ics. Tokenet er hemmeligheden (ingen login),
 * så kalenderprogrammer kan hente det. Et nyt token under Overblik gør det gamle link ugyldigt.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const token = (await params).token.replace(/\.ics$/i, "");
  if (!/^[A-Za-z0-9_-]{20,}$/.test(token)) return new Response("Not found", { status: 404 });
  const profile = await db.consultantProfile.findUnique({ where: { calendarFeedToken: token }, include: { user: true } });
  if (!profile || profile.user.deletedAt || profile.user.status !== "APPROVED") return new Response("Not found", { status: 404 });

  const locale = profile.user.locale === "en" ? "en" : "da";
  const t = await getTranslations({ locale, namespace: "calFeed" });
  const weeks = await consultantCalendar(profile.userId, WEEKS);
  const days: FeedDay[] = weeks.flatMap((w) => w.days.map((d) => ({ date: d.date, kind: d.kind, label: d.label })));
  const title = (d: FeedDay) => {
    if (d.kind === "off") return t("off");
    if (d.kind === "consulting") return d.label ? t("consulting", { client: d.label }) : t("consultingNoClient");
    if (d.kind === "fractional") return d.label ? t("fractional", { client: d.label }) : t("fractionalNoClient");
    if (d.kind === "equity") return d.label ? t("equity", { client: d.label }) : t("equityNoClient");
    return null;
  };
  const ics = buildIcs({
    name: t("name"),
    events: feedEvents(days, title),
    now: new Date(),
    uidSeed: crypto.createHash("sha256").update(profile.userId).digest("hex").slice(0, 16),
    description: (e) => t("description", { url: `${env.appUrl}/dashboard?day=${dateKey(e.start)}` }),
  });
  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="grvty.ics"',
      "Cache-Control": "private, max-age=900",
      "X-Robots-Tag": "noindex",
    },
  });
}
