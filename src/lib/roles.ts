/**
 * Køber og sælger (docs: kunderejser).
 *
 * Rollen kommer af det, brugeren er med i, ikke af kontotypen:
 * - sælger: har en godkendt sælgerprofil (eller oprettede sig som konsulent)
 * - køber: har en rolle i en købervirksomhed (organisation af typen CLIENT)
 * Én konto kan være begge dele. Kontotypen er kun udgangspunktet ved oprettelsen.
 */
import type { CurrentUser } from "./session";

type RoleUser = Pick<CurrentUser, "accountType" | "memberships"> & { profile?: { status: string } | null };

export function isSeller(user: RoleUser): boolean {
  return user.accountType === "CONSULTANT" || user.profile?.status === "APPROVED";
}

export function isBuyer(user: Pick<CurrentUser, "memberships">): boolean {
  return user.memberships.some((m) => m.organization.type === "CLIENT");
}

export function rolesOf(user: RoleUser) {
  const seller = isSeller(user);
  const buyer = isBuyer(user);
  return { seller, buyer, both: seller && buyer };
}

/** Prisma-filter for brugere, der kan sælge (bruges ved søgning efter konsulenter). */
export const sellerWhere = { OR: [{ accountType: "CONSULTANT" as const }, { profile: { is: { status: "APPROVED" as const } } }] };
