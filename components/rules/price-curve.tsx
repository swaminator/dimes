"use client";

import { useEffect, useId, useRef, useState } from "react";
import { priceAt, TICKS } from "@/lib/engine/ticker";

// Validated for the dark card surface (#130a29): lightness band, CVD separation,
// contrast. Hues follow the arcade theme, stepped into the chart-safe band.
const SERIES = [
  { label: "Star", open: 75, color: "#de7000" },
  { label: "Rotation", open: 35, color: "#0079ba" },
  { label: "Bench", open: 8, color: "#d91fa0" },
];

/** The worked example: a $30 claim order on the star. */
const ORDER = 30;
const ORDER_TICK = Array.from({ length: TICKS + 1 }, (_, k) => k).find((k) => priceAt(75, k) <= ORDER)!;

const M = { top: 16, right: 16, bottom: 32, left: 40 };

/** 9am + 1 minute per tick (the default 60-minute Ticker). */
function timeOf(tick: number) {
  const minutes = 9 * 60 + tick;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")}${h < 12 ? "am" : "pm"}`;
}

export function PriceCurve() {
  const [tick, setTick] = useState(ORDER_TICK);
  const sliderId = useId();
  // Lay the chart out at its real width, so text stays readable on phones.
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setW(Math.max(280, Math.round(entry.contentRect.width))));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const narrow = W < 480;
  const H = narrow ? 240 : 300;
  const plotW = W - M.left - M.right;
  const plotH = H - M.top - M.bottom;
  const x = (k: number) => M.left + (k / TICKS) * plotW;
  const y = (price: number) => M.top + plotH - (price / 80) * plotH;
  const stepPath = (open: number) => {
    let d = `M${x(0)},${y(priceAt(open, 0))}`;
    for (let k = 1; k <= TICKS; k++) d += `H${x(k)}V${y(priceAt(open, k))}`;
    return d;
  };
  const timeTicks = narrow ? [0, 24, 48] : [0, 12, 24, 36, 48, 60];

  function onPointer(e: React.PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    setTick(Math.max(0, Math.min(TICKS, Math.round(((px - M.left) / plotW) * TICKS))));
  }

  const tipLeft = x(tick) > W * 0.55;

  return (
    <figure className="flex flex-col gap-3 rounded-xl bg-card p-4 ring-1 ring-white/10">
      <figcaption className="flex flex-wrap items-center justify-between gap-3">
        <span className="font-display text-sm text-white">Price through the Ticker ($100 buy-in)</span>
        <ul role="list" className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {SERIES.map((s) => (
            <li key={s.label} className="flex items-center gap-2">
              <span className="h-0.5 w-4 rounded-full" style={{ backgroundColor: s.color }} />
              {s.label} (opens ${s.open})
            </li>
          ))}
        </ul>
      </figcaption>

      <div ref={box}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          width={W}
          height={H}
          className="block max-w-full touch-pan-y select-none"
          role="img"
          aria-label="Prices fall from the opening price to $1 between 9am and 10am. Expensive players lose dollars fastest."
          onPointerMove={onPointer}
          onPointerDown={onPointer}
        >
          {/* Recessive grid and axes */}
          {[0, 25, 50, 75].map((p) => (
            <g key={p}>
              <line x1={M.left} x2={W - M.right} y1={y(p)} y2={y(p)} stroke="white" strokeOpacity={p === 0 ? 0.3 : 0.08} />
              <text x={M.left - 8} y={y(p)} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-[11px]">
                ${p}
              </text>
            </g>
          ))}
          {timeTicks.map((k) => (
            <text
              key={k}
              x={x(k)}
              y={H - 10}
              textAnchor={k === 0 ? "start" : k === TICKS ? "end" : "middle"}
              className="fill-muted-foreground text-[11px]"
            >
              {timeOf(k)}
            </text>
          ))}

          {/* Worked example: a $30 claim order on the star */}
          <line x1={M.left} x2={W - M.right} y1={y(ORDER)} y2={y(ORDER)} stroke="white" strokeOpacity={0.35} strokeDasharray="4 4" />
          {!narrow && (
            <text x={W - M.right} y={y(ORDER) - 6} textAnchor="end" className="fill-foreground text-[11px]">
              Your claim order: ${ORDER}
            </text>
          )}

          {SERIES.map((s) => (
            <g key={s.label}>
              <path d={stepPath(s.open)} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" />
              {/* Direct label at the line's start, in text ink (the line carries the color). */}
              <text x={x(0) + 6} y={y(s.open) - 6} className="fill-foreground text-[11px]">
                {s.label} ${s.open}
              </text>
            </g>
          ))}

          {/* Fill marker where the order triggers, labeled above the dashed order line. */}
          <circle cx={x(ORDER_TICK)} cy={y(priceAt(75, ORDER_TICK))} r={6} fill="#de7000" stroke="#130a29" strokeWidth={2} />
          <text x={x(ORDER_TICK) + 10} y={y(ORDER) - 6} className="fill-foreground text-[11px]">
            {narrow ? `$${ORDER} order fills: $${priceAt(75, ORDER_TICK)}` : `Fills at ${timeOf(ORDER_TICK)} for $${priceAt(75, ORDER_TICK)}`}
          </text>

          {/* Crosshair */}
          <line x1={x(tick)} x2={x(tick)} y1={M.top} y2={M.top + plotH} stroke="white" strokeOpacity={0.4} />
          {SERIES.map((s) => (
            <circle key={s.label} cx={x(tick)} cy={y(priceAt(s.open, tick))} r={4} fill={s.color} stroke="#130a29" strokeWidth={2} />
          ))}
          <g transform={`translate(${tipLeft ? x(tick) - 132 : x(tick) + 10}, ${M.top + 4})`}>
            <rect width={122} height={74} rx={6} fill="#080319" stroke="white" strokeOpacity={0.15} />
            <text x={10} y={18} className="fill-foreground text-[11px] font-medium">
              {timeOf(tick)} · drop {tick}
            </text>
            {SERIES.map((s, i) => (
              <g key={s.label} transform={`translate(10, ${34 + i * 15})`}>
                <rect y={-7} width={8} height={8} rx={2} fill={s.color} />
                <text x={14} className="fill-muted-foreground text-[11px]">
                  {s.label}: <tspan className="fill-foreground tabular-nums">${priceAt(s.open, tick)}</tspan>
                </text>
              </g>
            ))}
          </g>
        </svg>
      </div>

      <div className="flex items-center gap-3">
        <label htmlFor={sliderId} className="shrink-0 text-sm text-muted-foreground">
          Scrub the hour
        </label>
        <input
          id={sliderId}
          type="range"
          min={0}
          max={TICKS}
          value={tick}
          onChange={(e) => setTick(Number(e.target.value))}
          className="w-full accent-fire-orange"
          aria-valuetext={`${timeOf(tick)}: ${SERIES.map((s) => `${s.label} $${priceAt(s.open, tick)}`).join(", ")}`}
        />
      </div>

      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground hover:text-white">Show as a table</summary>
        <table className="mt-2 w-full tabular-nums">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th className="py-1 font-normal">Time</th>
              {SERIES.map((s) => (
                <th key={s.label} className="py-1 text-right font-normal">
                  {s.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 11 }, (_, i) => i * 6).map((k) => (
              <tr key={k} className="border-t border-white/10">
                <td className="py-1">{timeOf(k)}</td>
                {SERIES.map((s) => (
                  <td key={s.label} className="py-1 text-right">
                    ${priceAt(s.open, k)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
