import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import {
  Home,
  Briefcase,
  Clock,
  Orbit,
  LayoutGrid,
  Lock,
  Coins,
  Gift,
  UserRound,
  MessageCircle,
  CheckCheck,
  Users,
  Building2,
  ShieldCheck,
  Bell,
  Plus,
  Sparkles,
} from "lucide-react";
import type { ReactNode } from "react";
import { getCurrentUser } from "@/lib/session";
import { allNextSteps } from "@/lib/next-steps";
import { db } from "@/lib/db";
import { Logo } from "@/components/ui";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { NavLink, BottomLink } from "@/components/nav-link";
import { CommandPalette } from "@/components/shell/command-palette";
import { MoreSheet } from "@/components/shell/more-sheet";
import { doSignOut } from "@/lib/signout-action";
import { rolesOf } from "@/lib/roles";
import { RoleTag } from "@/components/ds/role-tag";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { themeOf } from "@/lib/theme";

type Item = { href: string; label: string; icon: ReactNode; badge?: number; match?: string[]; role?: "buy" | "sell" };
type Group = { title: string; items: Item[] };
const I = (C: typeof Home) => <C size={18} strokeWidth={1.7} />;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const t = await getTranslations("shell");
  const tc = await getTranslations("common");
  const approved = user.status === "APPROVED";
  // Rollen følger adgang: sælger via godkendt profil (eller kontotype), køber via medlemskab af en køberorganisation.
  const roles = rolesOf(user);
  const isConsultant = roles.seller;
  const clientMembership = user.memberships.find((m) => m.organization.type === "CLIENT");
  const isClient = roles.buyer;
  const buyerOnly = isClient && !isConsultant;

  const steps = approved ? await allNextSteps(user) : { consultant: [], client: [], admin: [], total: 0 };
  const activeMine = approved
    ? await db.assignment.count({
        where: { status: { in: ["ACTIVE", "CONTRACTING"] }, team: { some: { userId: user.id, status: { not: "REMOVED" } } } },
      })
    : 0;
  const matchCount = steps.consultant.filter((s) => s.icon === "match" || s.icon === "nda").length;

  const groups: Group[] = [];
  if (!approved) {
    groups.push({
      title: t("groups.start"),
      items: [
        ...(user.accountType === "CONSULTANT" ? [{ href: "/onboarding", label: t("nav.onboarding"), icon: I(Sparkles) }] : []),
        { href: "/pending", label: t("nav.status"), icon: I(Clock) },
      ],
    });
  } else if (buyerOnly) {
    groups.push(
      {
        title: t("groups.work"),
        items: [
          { href: "/dashboard", label: t("nav.overview"), icon: I(Home) },
          { href: "/assignments", label: t("nav.assignments"), icon: I(Briefcase) },
          { href: "/approvals", label: t("nav.approvals"), icon: I(CheckCheck), badge: steps.client.filter((s) => s.icon !== "match" && s.icon !== "nda").length },
        ],
      },
      {
        title: t("groups.find"),
        items: [
          { href: "/consultants", label: t("nav.consultants"), icon: I(Users) },
          { href: "/searches", label: t("nav.confidential"), icon: I(Lock) },
        ],
      },
      { title: t("groups.money"), items: [{ href: "/billing", label: t("nav.billing"), icon: I(Coins) }] },
      {
        title: clientMembership!.organization.name,
        items: [
          { href: "/organization", label: t("nav.team"), icon: I(Building2) },
          { href: "/messages", label: t("nav.messages"), icon: I(MessageCircle) },
          { href: "/onboarding", label: t("nav.becomeSeller"), icon: I(Sparkles), match: ["/onboarding", "/profile"] },
        ],
      },
    );
  } else {
    groups.push(
      {
        title: t("groups.work"),
        items: [
          { href: "/dashboard", label: t("nav.overview"), icon: I(Home) },
          { href: "/assignments", label: t("nav.myAssignments"), icon: I(Briefcase), badge: activeMine },
          { href: "/time", label: t("nav.time"), icon: I(Clock), ...(roles.both ? { role: "sell" as const } : {}) },
          ...(isClient
            ? [{ href: "/approvals", label: t("nav.approvals"), icon: I(CheckCheck), badge: steps.client.filter((s) => s.icon !== "match" && s.icon !== "nda").length }]
            : []),
        ],
      },
      {
        title: t("groups.opportunities"),
        items: [
          { href: "/matches", label: t("nav.matches"), icon: I(Orbit), badge: matchCount },
          { href: "/opportunities", label: t("nav.board"), icon: I(LayoutGrid) },
          ...(roles.both ? [{ href: "/consultants", label: t("nav.consultants"), icon: I(Users), role: "buy" as const }] : []),
          { href: "/searches", label: t("nav.confidential"), icon: I(Lock) },
        ],
      },
      {
        title: t("groups.money"),
        items: [
          { href: "/billing", label: t("nav.billing"), icon: I(Coins) },
          { href: "/invite", label: t("nav.referrals"), icon: I(Gift) },
        ],
      },
      {
        title: t("groups.you"),
        items: [
          { href: user.profile?.status === "APPROVED" ? "/profile" : "/onboarding", label: t("nav.profile"), icon: I(UserRound), match: ["/onboarding", "/profile"] },
          { href: "/messages", label: t("nav.messages"), icon: I(MessageCircle) },
          ...(roles.both && clientMembership ? [{ href: "/organization", label: clientMembership.organization.name, icon: I(Building2), role: "buy" as const }] : []),
        ],
      },
    );
  }
  if (user.isAdmin && approved) {
    groups.push({ title: t("groups.admin"), items: [{ href: "/admin", label: t("nav.admin"), icon: I(ShieldCheck), badge: steps.admin.length }] });
  }

  const cta = approved
    ? { href: "/assignments/new", label: buyerOnly ? t("newAssignment") : t("bringIn") }
    : null;
  // Bundbjælken: de fire første punkter med korte etiketter på én linje. Resten ligger i Mere-arket.
  const tabKey: Record<string, string> = {
    "/onboarding": "onboarding",
    "/pending": "status",
    "/dashboard": "overview",
    "/assignments": buyerOnly ? "assignments" : "myAssignments",
    "/time": "time",
    "/approvals": "approvals",
    "/matches": "matches",
    "/consultants": "consultants",
  };
  const bottom = groups
    .flatMap((g) => g.items)
    .slice(0, 4)
    .map((i) => ({ ...i, label: tabKey[i.href] ? t(`tabs.${tabKey[i.href]}` as "tabs.overview") : i.label }));
  const inBottom = new Set(bottom.map((i) => i.href));
  const sheetGroups = groups
    .map((g) => ({ ...g, items: g.items.filter((i) => !inBottom.has(i.href)) }))
    .filter((g) => g.items.length > 0);
  const initials = (user.name ?? user.email)
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]!.toUpperCase())
    .join("");

  const theme = themeOf(user.theme);

  return (
    <div data-theme={theme} data-app-theme={theme} className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col gap-5 border-r border-line bg-(image:--sidebar-bg) px-3.5 py-5 lg:flex">
        <Link href="/dashboard" className="px-2.5 pb-1">
          <Logo />
        </Link>
        <nav className="flex flex-1 flex-col gap-4 overflow-y-auto" aria-label={t("mainNav")}>
          {groups.map((g) => (
            <div key={g.title} className="flex flex-col gap-0.5">
              <div className="truncate px-3 pb-1.5 text-[11px] font-semibold text-ink-4">{g.title}</div>
              {g.items.map((i) => (
                <NavLink
                  key={i.href}
                  href={i.href}
                  badge={i.badge}
                  icon={i.icon}
                  match={i.match}
                  extra={roles.both && i.role ? <RoleTag role={i.role}>{t(i.role === "buy" ? "roleBuy" : "roleSell")}</RoleTag> : undefined}
                >
                  {i.label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        {cta && (
          <Link href={cta.href} className="btn-primary w-full">
            <Plus size={16} strokeWidth={2} /> {cta.label}
          </Link>
        )}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-space/95 px-4 sm:h-16 sm:px-8 lg:bg-space/85 lg:backdrop-blur">
          <Link href="/dashboard" className="lg:hidden">
            <Logo className="text-lg" />
          </Link>
          <div className="hidden flex-1 sm:block">
            {approved && (
              <CommandPalette
                placeholder={t("searchPlaceholder")}
                hint={t("searchHint")}
                shortcuts={[
                  { label: t("nav.overview"), href: "/dashboard" },
                  { label: buyerOnly ? t("nav.assignments") : t("nav.myAssignments"), href: "/assignments" },
                  ...(cta ? [{ label: cta.label, href: cta.href }] : []),
                  { label: t("nav.messages"), href: "/messages" },
                ]}
              />
            )}
          </div>
          <div className="ml-auto flex items-center gap-2.5">
            <div className="hidden sm:block">
              <LocaleSwitcher />
            </div>
            <Link
              href="/notifications"
              className="relative grid h-[38px] w-[38px] place-items-center rounded-xl border border-line text-ink-2 hover:border-line-2"
              aria-label={t("notifications", { n: steps.total })}
            >
              <Bell size={18} strokeWidth={1.7} />
              {steps.total > 0 && (
                <span className="absolute -right-1 -top-1 min-w-[18px] rounded-full bg-cyan px-1 text-center text-[10.5px] font-bold leading-[18px] text-[#020207]">
                  {steps.total}
                </span>
              )}
            </Link>
            <details className="relative">
              <summary className="grid h-[38px] w-[38px] cursor-pointer list-none place-items-center rounded-full bg-[linear-gradient(135deg,#2B1880,#6E3BFF)] text-[13px] font-bold text-white">
                {initials}
              </summary>
              <div className="absolute right-0 z-40 mt-2 w-60 rounded-2xl border border-line-2 bg-surface-2 p-2 shadow-[0_20px_40px_-12px_rgba(0,0,0,0.7)]">
                <div className="px-3 py-2">
                  <div className="truncate font-semibold text-ink">{user.name ?? user.email}</div>
                  <div className="truncate text-xs text-ink-4">{user.email}</div>
                </div>
                <Link href="/account" className="block rounded-lg px-3 py-2 text-sm hover:bg-surface-3">{t("nav.account")}</Link>
                {isConsultant && <Link href="/organization" className="block rounded-lg px-3 py-2 text-sm hover:bg-surface-3">{t("nav.company")}</Link>}
                <Link href="/notifications" className="block rounded-lg px-3 py-2 text-sm hover:bg-surface-3">{t("nav.allNotifications")}</Link>
                <form action={doSignOut}>
                  <button className="w-full rounded-lg px-3 py-2 text-left text-sm text-ink-3 hover:bg-surface-3 hover:text-ink">{tc("signOut")}</button>
                </form>
              </div>
            </details>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-5 sm:px-8 sm:pt-7 lg:pb-10">{children}</main>
        <nav
          className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-space/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
          aria-label={t("mainNav")}
        >
          {bottom.map((i) => (
            <BottomLink key={i.href} href={i.href} icon={i.icon} match={i.match} badge={i.badge}>
              {i.label}
            </BottomLink>
          ))}
          <MoreSheet
            label={t("more")}
            groups={sheetGroups}
            languageLabel={tc("language")}
            language={<LocaleSwitcher block />}
            themeLabel={tc("theme")}
            theme={<ThemeSwitcher current={theme} block />}
            cta={
              cta && (
                <Link href={cta.href} className="btn-primary h-12 w-full text-sm">
                  <Plus size={16} strokeWidth={2} /> {cta.label}
                </Link>
              )
            }
          />
        </nav>
      </div>
    </div>
  );
}
