/** Budget/progress bar with optional time comparison. */
export function BudgetBar({ pct, height = 8 }: { pct: number; height?: number }) {
  const w = Math.max(0, Math.min(100, pct));
  return (
    <div className="overflow-hidden rounded-full bg-surface-3" style={{ height }} role="progressbar" aria-valuenow={Math.round(w)} aria-valuemin={0} aria-valuemax={100}>
      <span className="grad-bg block h-full" style={{ width: `${w}%` }} />
    </div>
  );
}
