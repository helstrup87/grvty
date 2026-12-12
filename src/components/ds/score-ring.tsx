/** Match score 0-100 as a small ring. */
export function ScoreRing({ score, size = 38 }: { score: number; size?: number }) {
  const p = Math.max(0, Math.min(100, score));
  return (
    <span
      className="num grid shrink-0 place-items-center rounded-full text-[12.5px] font-extrabold text-ink"
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle, var(--color-surface) 56%, transparent 57%), conic-gradient(#4FE3FF ${p}%, var(--color-line-2) 0)`,
      }}
      aria-label={`${p}/100`}
    >
      {p}
    </span>
  );
}
