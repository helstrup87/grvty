"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { MARK_GRADIENT } from "@/components/brand-paths";
import { cn } from "@/components/ui";

/**
 * Forsidens brand-øjeblik for markedspladsen: to baner af stjernelys, der kredser som et atom om Grvty, platformen i midten
 * (designmodellen › Forside: markedsplads). Banerne har mærkets form (ellipse 20 × 11 i 48-boksen) og er
 * drejet ±24°. Stregen er kun en svag glød; det er stjernerne, der tegner banen, som i BrandOrbit.
 * Stjernerne glider langsomt rundt, hver bane i sit tempo, og blinker svagt. Ved prefers-reduced-motion står de stille.
 */

const CX = 24;
const CY = 24;
const RX = 20;
const RY = 11;
const COUNT = 34;
const ELLIPSE = `M${CX + RX},${CY} A${RX},${RY} 0 1 1 ${CX - RX},${CY} A${RX},${RY} 0 1 1 ${CX + RX},${CY}`;

/** Deterministisk "tilfældighed", så server og klient tegner de samme stjerner. */
function rand(i: number, salt: number) {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

type Orbit = { rot: number; salt: number; lap: number };
const ORBITS: Orbit[] = [
  { rot: -24, salt: 0, lap: 96 },
  { rot: 24, salt: 40, lap: 110 },
];

function starsFor({ salt }: Orbit) {
  return Array.from({ length: COUNT }, (_, i) => {
    const at = (i + rand(i, salt + 1) * 0.6) / COUNT; // 0..1 langs banen
    const t = at * 2 * Math.PI;
    const off = (rand(i, salt + 2) - 0.5) * 0.9 * 0.6; // lidt spredning på tværs: et bånd af lys
    const tone = rand(i, salt + 7);
    return {
      at,
      off: +off.toFixed(3),
      x: +(CX + RX * Math.cos(t)).toFixed(2),
      y: +(CY - RY * Math.sin(t)).toFixed(2),
      r: +((0.022 + rand(i, salt + 4) * 0.02) * 1.6).toFixed(3),
      mag: +(0.3 + Math.pow(rand(i, salt + 3), 2.2) * 0.6).toFixed(2),
      color: tone < 0.6 ? "#ffffff" : tone < 0.85 ? "#dbe6ff" : "#fff1df",
      delay: +(0.3 + (i / COUNT) * 2.1).toFixed(2),
      twinkle: +(2.4 + rand(i, salt + 5) * 3.2).toFixed(2),
      phase: +(rand(i, salt + 6) * 4).toFixed(2),
    };
  });
}

type Star = ReturnType<typeof starsFor>[number];

function Light({ s }: { s: Star }) {
  return (
    <g opacity={s.mag}>
      <g className="orbit-star" style={{ "--d": `${s.delay}s`, "--tw": `${s.twinkle}s`, "--ph": `${s.phase}s` } as CSSProperties}>
        <circle r={s.r * 5} fill="url(#atom-halo)" />
        <circle r={s.r} fill={s.color} />
      </g>
    </g>
  );
}

export function PlatformAtom({ className, labels }: { className?: string; labels: { center: string; buyer: string; seller: string } }) {
  // null indtil klienten kender brugerens indstilling; så undgås et hop fra stillestående til bevægelse.
  const [motion, setMotion] = useState<boolean | null>(null);
  useEffect(() => {
    setMotion(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);
  const g = MARK_GRADIENT;

  return (
    <svg viewBox="-2 -2 52 52" className={cn("brand-orbit orbit-stars pointer-events-none absolute -z-10", className)} aria-hidden>
      <defs>
        <linearGradient id="atom-g" gradientUnits="userSpaceOnUse" x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2}>
          <stop offset="0" stopColor="#6E3BFF" />
          <stop offset="1" stopColor="#4FE3FF" />
        </linearGradient>
        <filter id="atom-glow" x="-10%" y="-20%" width="120%" height="140%">
          <feGaussianBlur stdDeviation="0.35" />
        </filter>
        <radialGradient id="atom-halo">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.2" stopColor="#dbe6ff" stopOpacity="0.22" />
          <stop offset="0.5" stopColor="#c9d8ff" stopOpacity="0.06" />
          <stop offset="1" stopColor="#c9d8ff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="atom-core">
          <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
          <stop offset="0.12" stopColor="#e6ecff" stopOpacity="0.6" />
          <stop offset="0.4" stopColor="#8b6cff" stopOpacity="0.16" />
          <stop offset="1" stopColor="#6e3bff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {ORBITS.map((o) => (
        <g key={o.rot} transform={`rotate(${o.rot} ${CX} ${CY})`}>
          <ellipse className="orbit-glow" cx={CX} cy={CY} rx={RX} ry={RY} fill="none" stroke="url(#atom-g)" strokeWidth={0.7} filter="url(#atom-glow)" opacity={0.16} />
          {motion === null
            ? null
            : starsFor(o).map((s, i) =>
                motion ? (
                  <g key={i}>
                    <animateMotion dur={`${o.lap}s`} begin={`${(-s.at * o.lap).toFixed(2)}s`} repeatCount="indefinite" path={ELLIPSE} />
                    <g transform={`translate(0 ${s.off})`}>
                      <Light s={s} />
                    </g>
                  </g>
                ) : (
                  <g key={i} transform={`translate(${s.x} ${s.y + s.off})`}>
                    <Light s={s} />
                  </g>
                ),
              )}
        </g>
      ))}
      <circle className="atom-core" cx={CX} cy={CY} r={4.2} fill="url(#atom-core)" />
      <circle cx={CX} cy={CY} r={0.32} fill="#fff" />
      <g fontSize={0.9} className="max-lg:hidden">
        <text x={CX} y={CY + 2.6} textAnchor="middle" fill="rgb(218 221 240 / 0.6)">
          {labels.center}
        </text>
        <text x={CX - 19.5} y={CY + 10.6} fill="rgb(168 241 255 / 0.55)">
          {labels.buyer}
        </text>
        <text x={CX + 19.5} y={CY + 10.6} textAnchor="end" fill="rgb(201 189 255 / 0.6)">
          {labels.seller}
        </text>
      </g>
    </svg>
  );
}
