"use server";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/session";
import { decideBasisCore, decideWeekCore } from "@/lib/approvals";

/**
 * Batch approval of time weeks and invoice bases. SoW versions and change requests are
 * never part of a batch – they must be read and approved one by one.
 */
export async function approveSelected(formData: FormData) {
  const user = await requireUser();
  const items = formData.getAll("items").map(String).slice(0, 50);
  let n = 0;
  for (const item of items) {
    const [kind, rest] = [item.slice(0, item.indexOf(":")), item.slice(item.indexOf(":") + 1)];
    if (kind === "time") {
      const [assignmentId, teamMemberId, week] = rest.split("|");
      if (await decideWeekCore(user, { assignmentId, teamMemberId, weekStart: new Date(week), approve: true })) n++;
    } else if (kind === "basis") {
      if (await decideBasisCore(user, rest, true)) n++;
    }
  }
  const back = String(formData.get("returnTo") ?? "/dashboard");
  redirect(`${back.startsWith("/") ? back : "/dashboard"}${back.includes("?") ? "&" : "?"}approved=${n}`);
}
