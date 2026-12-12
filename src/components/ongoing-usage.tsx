import { formatNumber } from "@/lib/money";

/**
 * Forbrug i måneden mod loftet på en løbende aftale eller rammen i en timebank.
 * Løbende: violet under 80 %, warning fra 80 %, danger over loftet.
 * Timebank (`hard`): klippekort med timer tilbage; fuld ramme vises som warning, aldrig "over".
 */
export function OngoingUsage({
  usage,
  cap,
  locale,
  hard,
  labels,
}: {
  usage: number;
  cap: number;
  locale: string;
  hard?: boolean;
  labels: { usage: string; hours: string; over: string; left?: string; full?: string };
}) {
  const over = !hard && usage > cap;
  const full = Boolean(hard) && usage >= cap - 1e-9;
  return (
    <div>
      <div className="flex justify-between gap-3 text-xs text-ink-3">
        <span>{labels.usage}</span>
        <span className={over ? "text-danger" : "text-ink"}>
          {formatNumber(usage, locale)} / {formatNumber(cap, locale)} {labels.hours}
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-label={labels.usage} aria-valuemin={0} aria-valuemax={cap} aria-valuenow={usage}>
        <div
          className={`h-full rounded-full ${over ? "bg-danger" : usage >= cap * 0.8 ? "bg-warning" : "bg-violet"}`}
          style={{ width: `${Math.min(100, (usage / cap) * 100)}%` }}
        />
      </div>
      {hard && !full && labels.left && <p className="mt-2 text-xs text-ink-3">{labels.left}</p>}
      {full && labels.full && <p className="mt-2 text-xs text-warning">{labels.full}</p>}
      {over && <p className="mt-2 text-xs text-danger">{labels.over}</p>}
    </div>
  );
}
