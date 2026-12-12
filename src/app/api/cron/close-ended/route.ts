import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { closeEndedAgreements } from "@/lib/close-ended";

/** Lukker opsagte løbende aftaler og timebanker efter slutdatoen, når al tid er godkendt. Kaldes dagligt med: Authorization: Bearer $CRON_SECRET */
export async function GET(req: Request) {
  if (!env.cronSecret || req.headers.get("authorization") !== `Bearer ${env.cronSecret}`) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  return NextResponse.json(await closeEndedAgreements());
}
