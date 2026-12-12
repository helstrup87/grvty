import { requireUser } from "@/lib/session";
import { rolesOf } from "@/lib/roles";
import { ConsultantOverview } from "@/components/dashboard/consultant-overview";
import { ClientOverview } from "@/components/dashboard/client-overview";
import { CombinedOverview } from "@/components/dashboard/combined-overview";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ approved?: string; view?: string; day?: string }> }) {
  const user = await requireUser();
  const { approved, view, day } = await searchParams;
  const roles = rolesOf(user);
  const done = Number(approved) || undefined;
  // Rollen følger adgang: én konto kan både købe og sælge og får så ét samlet overblik.
  if (roles.both) {
    return <CombinedOverview user={user} approved={done} view={view === "buy" || view === "sell" ? view : "all"} />;
  }
  if (roles.seller) return <ConsultantOverview user={user} day={day} />;
  return <ClientOverview user={user} approved={done} />;
}
