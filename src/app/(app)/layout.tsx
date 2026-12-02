import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getCurrentUser } from "@/lib/session";
import { db } from "@/lib/db";
import { Logo } from "@/components/ui";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { NavLink } from "@/components/nav-link";
import { doSignOut } from "@/lib/signout-action";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const t = await getTranslations("nav");
  const tc = await getTranslations("common");
  const approved = user.status === "APPROVED";
  const isConsultant = user.accountType === "CONSULTANT";
  const isClient = user.memberships.some((m) => m.organization.type === "CLIENT");
  const isApprover = user.memberships.some(
    (m) => m.organization.type === "CLIENT" && m.roles.some((r) => r === "APPROVER" || r === "OWNER"),
  );
  const isFinance = user.memberships.some((m) => m.roles.some((r) => r === "FINANCE" || r === "OWNER"));
  const unreadNotifications = await db.notification.count({ where: { userId: user.id, readAt: null } });

  const items: { href: string; label: string; show: boolean; badge?: number }[] = [
    { href: "/dashboard", label: t("dashboard"), show: approved },
    { href: "/onboarding", label: t("onboarding"), show: isConsultant },
    { href: "/profile", label: t("profile"), show: isConsultant && approved },
    { href: "/opportunities", label: t("opportunities"), show: isConsultant && approved },
    { href: "/matches", label: t("matches"), show: isConsultant && approved },
    { href: "/assignments", label: t("assignments"), show: approved },
    { href: "/consultants", label: t("consultants"), show: approved && (isClient || user.isAdmin) },
    { href: "/searches", label: t("searches"), show: approved },
    { href: "/time", label: t("time"), show: isConsultant && approved },
    { href: "/approvals", label: t("approvals"), show: approved && isApprover },
    { href: "/billing", label: t("billing"), show: approved && (isConsultant || isFinance) },
    { href: "/messages", label: t("messages"), show: approved },
    { href: "/organization", label: t("organization"), show: approved },
    { href: "/invite", label: t("invite"), show: approved },
    { href: "/notifications", label: t("notifications"), show: true, badge: unreadNotifications },
    { href: "/account", label: t("account"), show: true },
    { href: "/admin", label: t("admin"), show: user.isAdmin && approved },
  ];

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line bg-space/60 px-4 py-6 backdrop-blur lg:flex">
        <Link href="/dashboard" className="mb-8 px-2">
          <Logo />
        </Link>
        <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto">
          {items
            .filter((i) => i.show)
            .map((i) => (
              <NavLink key={i.href} href={i.href} badge={i.badge}>
                {i.label}
              </NavLink>
            ))}
        </nav>
        <div className="mt-4 space-y-3 border-t border-line pt-4">
          <div className="truncate px-2 text-xs text-ink-3">{user.email}</div>
          <div className="flex items-center justify-between px-1">
            <LocaleSwitcher />
            <form action={doSignOut}>
              <button className="text-xs text-ink-3 hover:text-ink">{tc("signOut")}</button>
            </form>
          </div>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-line px-4 py-3 lg:hidden">
          <Logo />
          <details className="relative">
            <summary className="btn-secondary cursor-pointer list-none px-3 py-1.5">Menu</summary>
            <nav className="absolute right-0 z-20 mt-2 flex w-56 flex-col gap-0.5 rounded-xl border border-line bg-surface p-2">
              {items
                .filter((i) => i.show)
                .map((i) => (
                  <NavLink key={i.href} href={i.href} badge={i.badge}>
                    {i.label}
                  </NavLink>
                ))}
              <div className="mt-2 flex items-center justify-between border-t border-line px-1 pt-2">
                <LocaleSwitcher />
                <form action={doSignOut}>
                  <button className="text-xs text-ink-3">{tc("signOut")}</button>
                </form>
              </div>
            </nav>
          </details>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-8">{children}</main>
      </div>
    </div>
  );
}
