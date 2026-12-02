import { getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui";

const tones = {
  DRAFT: "neutral",
  OPEN: "cyan",
  CONTRACTING: "violet",
  ACTIVE: "green",
  COMPLETED: "neutral",
  CANCELLED: "pink",
} as const;

export async function AssignmentStatusBadge({ status }: { status: keyof typeof tones }) {
  const t = await getTranslations("assignments");
  return <Badge tone={tones[status]}>{t(`status.${status}`)}</Badge>;
}
