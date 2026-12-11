"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { MARK_D } from "./brand-paths";

/**
 * Stjernelysene i BrandOrbit (forsiden). Stjernerne glider langsomt rundt langs banen: de tænder ved
 * banens start, følger den og slukker ved åbningen, hvorefter de begynder forfra. De blinker svagt undervejs.
 * Ved prefers-reduced-motion står de stille på banen. Bruger defs (brand-orbit-halo) fra BrandOrbit.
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
/** Sekunder for én tur langs hele banen. */
const LAP = 90;

/** Fireoddet stjerne med spidse, buede stråler (enhedsstørrelse: strålelængde 1). */
const SPARKLE = "M0 -1Q0.035 -0.035 1 0Q0.035 0.035 0 1Q-0.035 0.035 -1 0Q-0.035 -0.035 0 -1Z";

/** Deterministisk "tilfældighed", så server og klient tegner de samme stjerner. */
function rand(i: number, salt: number) {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const STARS = Array.from({ length: COUNT }, (_, i) => {
  const at = (i + 0.5 + (rand(i, 1) - 0.5) * 0.6) / COUNT; // 0..1 langs banen
  const t = ((T0 - SPAN * at) * Math.PI) / 180;
  // Lidt spredning på tværs af banen, så den ligner et bånd af lys og ikke en perlerække.
  const off = (rand(i, 2) - 0.5) * 0.9;
  const ex = (RX + off) * Math.cos(t);
  const ey = (RY + off * 0.6) * Math.sin(t);
  const k = rand(i, 3);
  // Tre slags: få klare stjerner med fire stråler, nogle mindre med korte stråler, resten små lyspunkter.
  const kind: "bright" | "spark" | "dot" = k > 0.88 ? "bright" : k > 0.62 ? "spark" : "dot";
  return {
    kind,
    at,
    off: +(off * 0.6).toFixed(3),
    x: +(CX + ex * Math.cos(PHI) - ey * Math.sin(PHI)).toFixed(2),
    y: +(CY + ex * Math.sin(PHI) + ey * Math.cos(PHI)).toFixed(2),
    r: +(kind === "bright" ? 0.06 + rand(i, 4) * 0.02 : 0.03 + rand(i, 4) * 0.025).toFixed(3),
    delay: +(0.3 + (i / COUNT) * 2.1).toFixed(2),
    twinkle: +(2.4 + rand(i, 5) * 3.2).toFixed(2),
    phase: +(rand(i, 6) * 4).toFixed(2),
  };
});

type Star = (typeof STARS)[number];

function Shape({ s, i }: { s: Star; i: number }) {
  return (
    <g
      className="orbit-star"
      style={{ "--d": `${s.delay}s`, "--tw": `${s.twinkle}s`, "--ph": `${s.phase}s` } as CSSProperties}
    >
      <circle r={s.r * (s.kind === "dot" ? 4 : 6)} fill="url(#brand-orbit-halo)" />
      {s.kind !== "dot" && <path d={SPARKLE} fill="#fff" transform={`scale(${(s.r * (s.kind === "bright" ? 6.5 : 4)).toFixed(3)})`} />}
      {s.kind === "bright" && <path d={SPARKLE} fill="#fff" opacity={0.6} transform={`rotate(45) scale(${(s.r * 3).toFixed(3)})`} />}
      <circle r={s.r} fill={s.kind === "dot" ? (i % 2 ? "#e4f9ff" : "#e6deff") : "#fff"} />
    </g>
  );
}

export function OrbitStars() {
  // null indtil klienten kender brugerens indstilling; så undgås et hop fra stillestående til bevægelse.
  const [motion, setMotion] = useState<boolean | null>(null);
  useEffect(() => {
    setMotion(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  if (motion === null) return null;

  if (!motion) {
    return (
      <g>
        {STARS.map((s, i) => (
          <g key={i} transform={`translate(${s.x} ${s.y})`}>
            <Shape s={s} i={i} />
          </g>
        ))}
      </g>
    );
  }

  return (
    <g>
      {STARS.map((s, i) => {
        const begin = `${(-s.at * LAP).toFixed(2)}s`;
        return (
          <g key={i} opacity={0}>
            <animateMotion dur={`${LAP}s`} begin={begin} repeatCount="indefinite" path={MARK_D} />
            {/* Tænder ved banens start og slukker ved åbningen, så overgangen ikke ses. */}
            <animate attributeName="opacity" dur={`${LAP}s`} begin={begin} repeatCount="indefinite" values="0;1;1;0" keyTimes="0;0.07;0.93;1" />
            <g transform={`translate(0 ${s.off})`}>
              <Shape s={s} i={i} />
            </g>
          </g>
        );
      })}
    </g>
  );
}
