import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/session";
import { AdminTabs } from "./tabs";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const t = await getTranslations("admin");
  return (
    <div>
      <div className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-lilac">Grvty admin</div>
      <AdminTabs
        items={[
          { href: "/admin", label: t("tabs.overview") },
          { href: "/admin/members", label: t("tabs.members") },
          { href: "/admin/assignments", label: t("tabs.assignments") },
          { href: "/admin/billing", label: t("tabs.billing") },
          { href: "/admin/legal", label: t("tabs.legal") },
          { href: "/admin/settings", label: t("tabs.settings") },
          { href: "/admin/audit", label: t("tabs.audit") },
        ]}
      />
      {children}
    </div>
  );
}
