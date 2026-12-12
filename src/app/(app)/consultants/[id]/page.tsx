import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { reputationFor } from "@/lib/reputation";
import { requiresStagedDisclosure } from "@/lib/matching";
import { PageHeader } from "@/components/ui";
import { ProfileCard } from "@/components/profile/profile-card";

/**
 * Full profile view. Allowed for: the consultant, admins, PUBLIC profiles, and people who
 * share an assignment/match with the consultant where identity has been revealed.
 */
export default async function ConsultantPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const t = await getTranslations("consultants");
  const u = await db.user.findUnique({ where: { id }, include: { profile: { include: { certifications: true, experiences: { where: { confirmed: true } } } } } });
  if (!u?.profile) notFound();
  const orgIds = user.memberships.map((m) => m.organizationId);
  let allowed = user.isAdmin || u.id === user.id || (u.profile.status === "APPROVED" && u.profile.visibility === "PUBLIC");
  if (!allowed) {
    const sharedTeam = await db.teamMember.findFirst({
      where: {
        userId: id,
        status: { not: "REMOVED" },
        assignment: { OR: [{ clientOrgId: { in: orgIds } }, { createdById: user.id }, { originatorId: user.id }, { team: { some: { userId: user.id } } }] },
      },
    });
    const matches = await db.match.findMany({
      where: {
        consultantUserId: id,
        status: "MUTUAL",
        OR: [{ assignment: { OR: [{ clientOrgId: { in: orgIds } }, { createdById: user.id }] } }, { search: { ownerId: user.id } }],
      },
      include: { assignment: true, search: true },
    });
    const revealedMatch = matches.some(
      (m) =>
        m.identityRevealedAt ||
        !requiresStagedDisclosure({ confidential: Boolean(m.search) || m.assignment?.visibility === "CONFIDENTIAL", profileVisibility: u.profile!.visibility }),
    );
    allowed = Boolean(sharedTeam) || revealedMatch;
  }
  if (!allowed) notFound();
  const reputation = await reputationFor(id);
  return (
    <div>
      <PageHeader title={u.name ?? u.email} subtitle={t("profileSubtitle")} />
      <ProfileCard profile={u.profile} name={u.name} reputation={reputation} />
    </div>
  );
}
