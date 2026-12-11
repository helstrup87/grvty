"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/components/ui";

/**
 * Forsidens "Fra idé til betaling": forløbsringen (signatur, DESIGN.md › Komponenter) i stor skala.
 * Ringen går selv gennem de 7 trin; under den forklares det aktuelle trin, og en segmentbjælke lader
 * brugeren vælge et trin selv (så stopper den automatiske afspilning). Virker ens på mobil og desktop.
 * Ved prefers-reduced-motion afspilles intet automatisk.
 */

type Step = { name: string; text: string };

const STEP_MS = 3600;

// Ringens geometri (viewBox 360 × 178): en åben bue fra 192° til -12°, som LifecycleRing.
const W = 360;
const H = 178;
const CX = W / 2;
const CY = 140;
const RX = 150;
const RY = 92;
const A0 = (192 * Math.PI) / 180;
const A1 = (-12 * Math.PI) / 180;
const P = (t: number) => {
  const a = A0 + (A1 - A0) * t;
  return [+(CX + RX * Math.cos(a)).toFixed(1), +(CY - RY * Math.sin(a)).toFixed(1)] as const;
};
const arc = (to: number) =>
  Array.from({ length: 81 }, (_, i) => P((i / 80) * to))
    .map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(" ");
const FULL = arc(1);

export function FlowOrbit({ steps, stepOf, choose }: { steps: Step[]; stepOf: string; choose: string }) {
  const n = steps.length;
  const [cur, setCur] = useState(0);
  const [auto, setAuto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Automatisk afspilning, kun når ringen er i syne, fanen er aktiv, og brugeren ikke har valgt selv.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setAuto(true);
  }, []);
  useEffect(() => {
    if (!auto) return;
    let visible = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    const sync = () => {
      const run = visible && document.visibilityState === "visible";
      if (run && !timer) timer = setInterval(() => setCur((c) => (c + 1) % n), STEP_MS);
      if (!run && timer) {
        clearInterval(timer);
        timer = undefined;
      }
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      sync();
    }, { threshold: 0.4 });
    if (ref.current) io.observe(ref.current);
    document.addEventListener("visibilitychange", sync);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
      if (timer) clearInterval(timer);
    };
  }, [auto, n]);

  const t = cur / (n - 1);
  const label = (s: string, i: number) => stepOf.replace("{n}", String(i + 1)).replace("{total}", String(n)).replace("{step}", s);

  return (
    <div ref={ref} className="grid items-center gap-6 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:gap-14">
      <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto w-full max-w-[520px]" aria-hidden>
        <defs>
          <linearGradient id="flow-orbit-g" x1="0" x2="1">
            <stop offset="0" stopColor="#6E3BFF" />
            <stop offset="1" stopColor="#4FE3FF" />
          </linearGradient>
          <filter id="flow-orbit-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="4" />
          </filter>
        </defs>
        <path d={FULL} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth={6} strokeLinecap="round" />
        {/* Fremdriften tegnes som én bue, der vokser blødt til det aktuelle trin. */}
        <path
          d={FULL}
          fill="none"
          stroke="url(#flow-orbit-g)"
          strokeWidth={6}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray="1 1"
          strokeDashoffset={1 - Math.max(t, 0.0001)}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
        {steps.map((s, i) => {
          const [x, y] = P(i / (n - 1));
          const done = i < cur;
          const here = i === cur;
          return (
            <g key={s.name}>
              {here && <circle cx={x} cy={y} r={14} fill="#4FE3FF" opacity={0.35} filter="url(#flow-orbit-glow)" />}
              <circle
                cx={x}
                cy={y}
                r={here ? 9 : 4.5}
                fill={here ? "#020207" : done ? "#fff" : "rgba(255,255,255,.28)"}
                stroke={here ? "#4FE3FF" : "none"}
                strokeWidth={3}
                className="transition-all duration-500"
              />
            </g>
          );
        })}
        <text key={cur} x={CX} y={CY - 6} textAnchor="middle" fill="#fff" fontSize={32} fontWeight={800} letterSpacing="-0.03em" className="flow-step">
          {steps[cur].name}
        </text>
      </svg>

      <div>
        <div className="min-h-[112px] sm:min-h-[96px]" aria-live={auto ? "off" : "polite"}>
          <div key={cur} className="flow-step">
            <div className="num text-[13px] font-semibold text-ice">
              {String(cur + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}
            </div>
            <p className="mt-2 max-w-[440px] text-[17px] leading-relaxed text-ink-2">
              <b className="text-ink">{steps[cur].name}.</b> {steps[cur].text}
            </p>
          </div>
        </div>
        <div className="mt-6 flex gap-1.5" role="group" aria-label={choose}>
          {steps.map((s, i) => (
            <button
              key={s.name}
              type="button"
              onClick={() => {
                setAuto(false);
                setCur(i);
              }}
              aria-label={label(s.name, i)}
              aria-current={i === cur ? "step" : undefined}
              className="group relative h-8 flex-1 rounded-full"
            >
              <span className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 overflow-hidden rounded-full bg-line-2">
                <span
                  className={cn(
                    "absolute inset-y-0 left-0 rounded-full grad-bg",
                    i < cur && "w-full",
                    i > cur && "w-0",
                    i === cur && (auto ? "flow-seg" : "w-full"),
                  )}
                  style={i === cur && auto ? { animationDuration: `${STEP_MS}ms` } : undefined}
                  key={i === cur ? `a${cur}` : undefined}
                />
              </span>
            </button>
          ))}
        </div>
        <div className="mt-1.5 flex gap-1.5 text-[11px] text-ink-4 max-sm:hidden">
          {steps.map((s, i) => (
            <span key={s.name} className={cn("flex-1 truncate", i === cur && "text-ink")}>
              {s.name}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
