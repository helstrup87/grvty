import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Membership, OrgRole, Organization, ProfileStatus, User } from "@prisma/client";
import { auth } from "./auth";
import { db } from "./db";

export type CurrentUser = User & {
  memberships: (Membership & { organization: Organization })[];
  /** Sælgerprofilen, hvis brugeren har en. Bruges til at afgøre sælgerrollen (src/lib/roles.ts). */
  profile?: { status: ProfileStatus } | null;
};

const SESSION_COOKIES = ["__Secure-authjs.session-token", "authjs.session-token"];

export async function currentSessionToken(): Promise<string | null> {
  const jar = await cookies();
  for (const name of SESSION_COOKIES) {
    const v = jar.get(name)?.value;
    if (v) return v;
  }
  return null;
}

/** Returns the signed-in user (with memberships) or null. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await auth();
  if (!session?.user?.id) return null;
  return db.user.findUnique({
    where: { id: session.user.id },
    include: { memberships: { include: { organization: true } }, profile: { select: { status: true } } },
  });
}

const SENSITIVE_ROLES: OrgRole[] = ["APPROVER", "FINANCE"];

/** 2FA is mandatory for admins and for approver/finance roles. */
export function requiresTwoFactor(user: CurrentUser): boolean {
  if (user.isAdmin) return true;
  return user.memberships.some((m) => m.roles.some((r) => SENSITIVE_ROLES.includes(r)));
}

async function twoFactorVerifiedForSession(): Promise<boolean> {
  const token = await currentSessionToken();
  if (!token) return false;
  const s = await db.session.findUnique({ where: { sessionToken: token } });
  return Boolean(s?.twoFactorVerified);
}

type RequireOptions = {
  /** Allow users whose account is not yet approved (e.g. onboarding while pending). */
  allowPending?: boolean;
  /** Skip the 2FA gate (used by the 2FA pages themselves). */
  skipTwoFactor?: boolean;
};

/** Gatekeeper for authenticated pages and server actions. */
export async function requireUser(opts: RequireOptions = {}): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.deletedAt || user.status === "SUSPENDED" || user.status === "REJECTED") redirect("/account-closed");

  if (!opts.skipTwoFactor && requiresTwoFactor(user)) {
    if (!user.totpEnabled) redirect("/security/2fa");
    if (!(await twoFactorVerifiedForSession())) redirect("/security/2fa/verify");
  }

  if (!opts.allowPending && user.status !== "APPROVED") {
    // First-time users have to tell us who they are before approval.
    redirect(user.applicationMessage === null ? "/welcome" : "/pending");
  }
  return user;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (!user.isAdmin) redirect("/dashboard");
  return user;
}

export function hasOrgRole(user: CurrentUser, organizationId: string | null | undefined, ...roles: OrgRole[]) {
  if (!organizationId) return false;
  const m = user.memberships.find((x) => x.organizationId === organizationId);
  if (!m) return false;
  return roles.length === 0 || m.roles.includes("OWNER") || m.roles.some((r) => roles.includes(r));
}

export function clientOrgs(user: CurrentUser) {
  return user.memberships.filter((m) => m.organization.type === "CLIENT");
}

export function supplierOrgs(user: CurrentUser) {
  return user.memberships.filter((m) => m.organization.type === "SUPPLIER");
}

export class ForbiddenError extends Error {
  constructor(message = "Forbidden") {
    super(message);
  }
}

export function assert(condition: unknown, message = "Forbidden"): asserts condition {
  if (!condition) throw new ForbiddenError(message);
}
