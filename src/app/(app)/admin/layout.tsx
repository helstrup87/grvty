import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/session";
import { TabNav } from "@/components/tab-nav";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const t = await getTranslations("admin");
  return (
    <div>
      <TabNav
        base="/admin"
        items={[
          { href: "/admin", label: t("tabs.overview") },
          { href: "/admin/members", label: t("tabs.members") },
          { href: "/admin/assignments", label: t("tabs.assignments") },
          { href: "/admin/billing", label: t("tabs.billing") },
          { href: "/admin/legal", label: t("tabs.legal") },
          { href: "/admin/settings", label: t("tabs.settings") },
          { href: "/admin/audit", label: t("tabs.audit") },
          { href: "/admin/styleguide", label: t("tabs.styleguide") },
        ]}
      />
      {children}
    </div>
  );
}
