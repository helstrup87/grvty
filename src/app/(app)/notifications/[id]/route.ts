import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { env } from "@/lib/env";

/** Marks a notification as read and follows its link. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  const { id } = await params;
  if (!user) return NextResponse.redirect(`${env.appUrl}/login`);
  const n = await db.notification.findFirst({ where: { id, userId: user.id } });
  if (!n) return NextResponse.redirect(`${env.appUrl}/notifications`);
  await db.notification.update({ where: { id }, data: { readAt: n.readAt ?? new Date() } });
  const link = n.link && n.link.startsWith("/") ? n.link : "/notifications";
  return NextResponse.redirect(`${env.appUrl}${link}`);
}
