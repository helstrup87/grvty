import { getTranslations } from "next-intl/server";
import { LIFECYCLE } from "@/lib/lifecycle";

/** Signature: assignment progress drawn as an orbit arc with 7 stops. */
export async function LifecycleRing({ index, size = 150 }: { index: number; size?: number }) {
  const t = await getTranslations("ds");
  const w = size;
  const h = Math.round(size * 0.64);
  const cx = w / 2;
  const cy = h / 2 + 12;
  const rx = w / 2 - 10;
  const ry = h / 2 - 12;
  const a0 = (192 * Math.PI) / 180;
  const a1 = (-12 * Math.PI) / 180;
  const n = LIFECYCLE.length;
  const P = (tt: number) => {
    const a = a0 + (a1 - a0) * tt;
    return [cx + rx * Math.cos(a), cy - ry * Math.sin(a)] as const;
  };
  const tcur = index / (n - 1);
  const path = Array.from({ length: 61 }, (_, i) => P((i / 60) * tcur))
    .map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(" ");
  const id = `lr${index}${size}`;
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={t("lifecycleAria", { step: t(`steps.${LIFECYCLE[index]}`), n: index + 1, total: n })}>
      <defs>
        <linearGradient id={id} x1="0" x2="1">
          <stop offset="0" stopColor="#6E3BFF" />
          <stop offset="1" stopColor="#4FE3FF" />
        </linearGradient>
      </defs>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" style={{ stroke: "var(--color-line)" }} strokeWidth={6} />
      {index > 0 && <path d={path} fill="none" stroke={`url(#${id})`} strokeWidth={6} strokeLinecap="round" />}
      {LIFECYCLE.map((s, i) => {
        const [x, y] = P(i / (n - 1));
        return i === index ? (
          <circle key={s} cx={x} cy={y} r={7} style={{ fill: "var(--color-space)" }} stroke="#4FE3FF" strokeWidth={2.5} />
        ) : (
          <circle key={s} cx={x} cy={y} r={3} style={{ fill: i < index ? "var(--color-ink)" : "var(--color-line-2)" }} />
        );
      })}
      <text x={cx} y={cy - 2} textAnchor="middle" style={{ fill: "var(--color-ink)" }} fontSize={12} fontWeight={700}>
        {t(`steps.${LIFECYCLE[index]}`)}
      </text>
      <text x={cx} y={cy + 12} textAnchor="middle" style={{ fill: "var(--color-ink-4)" }} fontSize={9.5}>
        {t("stepOf", { n: index + 1, total: n })}
      </text>
    </svg>
  );
}
