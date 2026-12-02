"use server";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { splitList } from "@/lib/profile";
import { runSearchAgent } from "@/lib/search-agents";
import { audit } from "@/lib/audit";

function s(formData: FormData, k: string) {
  return String(formData.get(k) ?? "").trim();
}

export async function createSearch(formData: FormData) {
  const user = await requireUser();
  const title = s(formData, "title");
  const publicSummary = s(formData, "publicSummary");
  const criteria = s(formData, "criteria");
  if (!title || !publicSummary || !criteria) redirect("/searches/new?error=1");
  const orgId = s(formData, "organizationId");
  const search = await db.confidentialSearch.create({
    data: {
      ownerId: user.id,
      organizationId: user.memberships.some((m) => m.organizationId === orgId) ? orgId : null,
      title,
      publicSummary,
      criteria,
      capabilities: splitList(formData.get("capabilities")),
    },
  });
  await audit(user.id, "search.created", "ConfidentialSearch", search.id);
  try {
    await runSearchAgent(search, await getLocale());
  } catch (e) {
    console.error("[search-agent]", e);
  }
  redirect(`/searches/${search.id}`);
}

export async function runSearchNow(formData: FormData) {
  const user = await requireUser();
  const search = await db.confidentialSearch.findFirst({ where: { id: s(formData, "id"), ownerId: user.id } });
  if (!search) redirect("/searches");
  let n = 0;
  try {
    n = await runSearchAgent(search, await getLocale());
  } catch (e) {
    console.error("[search-agent]", e);
    redirect(`/searches/${search.id}?error=ai`);
  }
  redirect(`/searches/${search.id}?ran=${n}`);
}

export async function setSearchStatus(formData: FormData) {
  const user = await requireUser();
  const status = s(formData, "status");
  if (!["ACTIVE", "PAUSED", "CLOSED"].includes(status)) return;
  await db.confidentialSearch.updateMany({
    where: { id: s(formData, "id"), ownerId: user.id },
    data: { status: status as "ACTIVE" | "PAUSED" | "CLOSED" },
  });
  await audit(user.id, `search.${status.toLowerCase()}`, "ConfidentialSearch", s(formData, "id"));
  redirect(`/searches/${s(formData, "id")}`);
}
