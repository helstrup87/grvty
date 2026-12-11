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

/** Fireoddet stjerne med spidse, buede stråler (enhedsstørrelse: strålelængde 1). */
const SPARKLE = "M0 -1Q0.035 -0.035 1 0Q0.035 0.035 0 1Q-0.035 0.035 -1 0Q-0.035 -0.035 0 -1Z";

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
  const k = rand(i, 3);
  // Tre slags: få klare stjerner med fire stråler, nogle mindre med korte stråler, resten små lyspunkter.
  const kind: "bright" | "spark" | "dot" = k > 0.88 ? "bright" : k > 0.62 ? "spark" : "dot";
  const big = kind === "bright";
  return {
    kind,
    x: +x.toFixed(2),
    y: +y.toFixed(2),
    r: +(big ? 0.06 + rand(i, 4) * 0.02 : 0.03 + rand(i, 4) * 0.025).toFixed(3),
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
        <radialGradient id="brand-orbit-halo">
          <stop offset="0" stopColor="#fff" stopOpacity="0.8" />
          <stop offset="0.3" stopColor="#c9d8ff" stopOpacity="0.28" />
          <stop offset="1" stopColor="#8fa8ff" stopOpacity="0" />
        </radialGradient>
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
        <g>
          {STARS.map((s, i) => (
            <g
              key={i}
              className="orbit-star"
              transform={`translate(${s.x} ${s.y})`}
              style={
                {
                  "--d": `${s.delay}s`,
                  "--tw": `${s.twinkle}s`,
                  "--ph": `${s.phase}s`,
                } as React.CSSProperties
              }
            >
              <circle r={s.r * (s.kind === "dot" ? 4 : 6)} fill="url(#brand-orbit-halo)" />
              {s.kind !== "dot" && (
                <path d={SPARKLE} fill="#fff" transform={`scale(${(s.r * (s.kind === "bright" ? 6.5 : 4)).toFixed(3)})`} />
              )}
              {s.kind === "bright" && (
                <path d={SPARKLE} fill="#fff" opacity={0.6} transform={`rotate(45) scale(${(s.r * 3).toFixed(3)})`} />
              )}
              <circle r={s.r} fill={s.kind === "dot" ? (i % 2 ? "#e4f9ff" : "#e6deff") : "#fff"} />
            </g>
          ))}
        </g>
      ) : (
        <path d={MARK_D} fill="none" stroke="url(#brand-orbit-g)" strokeWidth={2.5} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      )}
    </svg>
  );
}
