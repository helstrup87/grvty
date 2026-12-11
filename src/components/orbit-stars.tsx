"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { MARK_D } from "./brand-paths";

/**
 * Stjernelysene i BrandOrbit (forsiden). Stjernerne glider langsomt rundt langs banen: de tænder ved
 * banens start, følger den og slukker ved åbningen, hvorefter de begynder forfra. Hver stjerne er et lyspunkt
 * med lav, varierende styrke (som en fotografisk nattehimmel), og de blinker svagt undervejs.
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
  // Lysstyrke som på en rigtig himmel: de fleste svage, få klarere. Farvetone: hvid, kølig blå eller varm.
  const mag = 0.35 + Math.pow(rand(i, 3), 2.2) * 0.6;
  const tone = rand(i, 7);
  return {
    at,
    off: +(off * 0.6).toFixed(3),
    x: +(CX + ex * Math.cos(PHI) - ey * Math.sin(PHI)).toFixed(2),
    y: +(CY + ex * Math.sin(PHI) + ey * Math.cos(PHI)).toFixed(2),
    r: +(0.022 + rand(i, 4) * 0.02).toFixed(3),
    mag: +mag.toFixed(2),
    color: tone < 0.6 ? "#ffffff" : tone < 0.85 ? "#dbe6ff" : "#fff1df",
    delay: +(0.3 + (i / COUNT) * 2.1).toFixed(2),
    twinkle: +(2.4 + rand(i, 5) * 3.2).toFixed(2),
    phase: +(rand(i, 6) * 4).toFixed(2),
  };
});

type Star = (typeof STARS)[number];

function Shape({ s }: { s: Star }) {
  // Et lyspunkt: en lille, skarp kerne i en blød glorie. Ingen stråler.
  return (
    <g opacity={s.mag}>
      <g
        className="orbit-star"
        style={{ "--d": `${s.delay}s`, "--tw": `${s.twinkle}s`, "--ph": `${s.phase}s` } as CSSProperties}
      >
        <circle r={s.r * 5} fill="url(#brand-orbit-halo)" />
        <circle r={s.r} fill={s.color} />
      </g>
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
            <Shape s={s} />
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
              <Shape s={s} />
            </g>
          </g>
        );
      })}
    </g>
  );
}
