import { MARK_BOX, MARK_D, MARK_GRADIENT } from "./brand-paths";
import { cn } from "./ui";

/**
 * Brand-øjeblik: logoets åbne bane i stor skala (forside, login). Samme geometri som mærket,
 * men med tynd streg og en svag glød. Kun i brand-øjeblikke, aldrig i arbejdsskærme (DESIGN.md › Logo).
 * Placering og størrelse sættes med className (position: absolute).
 * `stars`: banen tegnes af små stjernelys i stedet for en streg. De tænder et efter et langs banen
 * og blinker svagt (forsiden).
 */

// Banens ellipse (samme som MARK_D): centrum 24,24, radier 20/11, drejet -18°. Buen går fra t=50° ned til t=-250°.
const CX = 24;
const CY = 24;
const RX = 20;
const RY = 11;
const PHI = (-18 * Math.PI) / 180;
const T0 = 50;
const SPAN = 300;
const COUNT = 40;

/** Deterministisk "tilfældighed", så server og klient tegner de samme stjerner. */
function rand(i: number, salt: number) {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const STARS = Array.from({ length: COUNT }, (_, i) => {
  const t = ((T0 - (SPAN * (i + 0.5 + (rand(i, 1) - 0.5) * 0.6)) / COUNT) * Math.PI) / 180;
  // Lidt spredning på tværs af banen, så den ligner et bånd af lys og ikke en perlerække.
  const off = (rand(i, 2) - 0.5) * 0.9;
  const ex = (RX + off) * Math.cos(t);
  const ey = (RY + off * 0.6) * Math.sin(t);
  const x = CX + ex * Math.cos(PHI) - ey * Math.sin(PHI);
  const y = CY + ex * Math.sin(PHI) + ey * Math.cos(PHI);
  const big = rand(i, 3) > 0.88;
  return {
    x: +x.toFixed(2),
    y: +y.toFixed(2),
    r: +(big ? 0.09 + rand(i, 4) * 0.03 : 0.035 + rand(i, 4) * 0.04).toFixed(3),
    big,
    delay: +(0.3 + (i / COUNT) * 2.1).toFixed(2),
    twinkle: +(2.4 + rand(i, 5) * 3.2).toFixed(2),
    phase: +(rand(i, 6) * 4).toFixed(2),
  };
});

export function BrandOrbit({ className, stars = false }: { className?: string; stars?: boolean }) {
  const [x, y, w, h] = MARK_BOX;
  const pad = 4;
  const g = MARK_GRADIENT;
  return (
    <svg
      viewBox={`${x - pad} ${y - pad} ${w + pad * 2} ${h + pad * 2}`}
      className={cn("brand-orbit pointer-events-none absolute -z-10", stars && "orbit-stars", className)}
      aria-hidden
    >
      <defs>
        <linearGradient id="brand-orbit-g" gradientUnits="userSpaceOnUse" x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2}>
          <stop offset="0" stopColor="#6E3BFF" />
          <stop offset="1" stopColor="#4FE3FF" />
        </linearGradient>
        <filter id="brand-orbit-glow" x="-10%" y="-20%" width="120%" height="140%">
          <feGaussianBlur stdDeviation="0.35" />
        </filter>
        <filter id="brand-orbit-star" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="0.12" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <path
        className="orbit-glow"
        d={MARK_D}
        fill="none"
        stroke="url(#brand-orbit-g)"
        strokeWidth={1.6}
        strokeLinecap="round"
        filter="url(#brand-orbit-glow)"
        opacity={stars ? 0.45 : 0.55}
      />
      {stars ? (
        <g filter="url(#brand-orbit-star)">
          {STARS.map((s, i) => (
            <circle
              key={i}
              className="orbit-star"
              cx={s.x}
              cy={s.y}
              r={s.r}
              fill={s.big ? "#fff" : i % 2 ? "#e4f9ff" : "#e6deff"}
              style={
                {
                  "--d": `${s.delay}s`,
                  "--tw": `${s.twinkle}s`,
                  "--ph": `${s.phase}s`,
                } as React.CSSProperties
              }
            />
          ))}
        </g>
      ) : (
        <path d={MARK_D} fill="none" stroke="url(#brand-orbit-g)" strokeWidth={2.5} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      )}
    </svg>
  );
}
