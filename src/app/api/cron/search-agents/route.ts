import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { runSearchAgent } from "@/lib/search-agents";

/** Runs all active confidential search agents. Call daily with: Authorization: Bearer $CRON_SECRET */
export async function GET(req: Request) {
  if (!env.cronSecret || req.headers.get("authorization") !== `Bearer ${env.cronSecret}`) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  const searches = await db.confidentialSearch.findMany({ where: { status: "ACTIVE" }, include: { owner: true } });
  let created = 0;
  for (const s of searches) {
    try {
      created += await runSearchAgent(s, s.owner.locale);
    } catch (e) {
      console.error("[cron:search-agents]", s.id, e);
    }
  }
  return NextResponse.json({ searches: searches.length, newMatches: created });
}
