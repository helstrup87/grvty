import { requireUser } from "@/lib/session";
import { ConsultantOverview } from "@/components/dashboard/consultant-overview";
import { ClientOverview } from "@/components/dashboard/client-overview";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ approved?: string }> }) {
  const user = await requireUser();
  const { approved } = await searchParams;
  const isClient = user.memberships.some((m) => m.organization.type === "CLIENT");
  if (user.accountType === "CONSULTANT") {
    return (
      <div className="space-y-10">
        <ConsultantOverview user={user} />
        {isClient && <ClientOverview user={user} approved={Number(approved) || undefined} />}
      </div>
    );
  }
  return <ClientOverview user={user} approved={Number(approved) || undefined} />;
}
