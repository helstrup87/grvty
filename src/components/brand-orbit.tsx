import { MARK_BOX, MARK_D, MARK_GRADIENT } from "./brand-paths";
import { cn } from "./ui";
import { OrbitStars } from "./orbit-stars";

/**
 * Brand-øjeblik: logoets åbne bane i stor skala (forside, login). Samme geometri som mærket,
 * men med tynd streg og en svag glød. Kun i brand-øjeblikke, aldrig i arbejdsskærme (DESIGN.md › Logo).
 * Placering og størrelse sættes med className (position: absolute).
 * `stars`: banen tegnes af små stjernelys i stedet for en streg. De glider langsomt rundt langs banen
 * og blinker svagt (forside og login). Se OrbitStars.
 */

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
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.2" stopColor="#dbe6ff" stopOpacity="0.22" />
          <stop offset="0.5" stopColor="#c9d8ff" stopOpacity="0.06" />
          <stop offset="1" stopColor="#c9d8ff" stopOpacity="0" />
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
        <OrbitStars />
      ) : (
        <path d={MARK_D} fill="none" stroke="url(#brand-orbit-g)" strokeWidth={2.5} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      )}
    </svg>
  );
}
