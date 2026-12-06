"use client";

import { useId, useMemo, useRef, useState } from "react";
import styles from "./Chart.module.css";

/* ------------------------------------------------------------------ */
/* path helpers                                                        */
/* ------------------------------------------------------------------ */

function smoothPath(points: [number, number][]) {
  if (points.length < 2) return "";
  let d = `M${points[0][0]},${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C${c1x.toFixed(2)},${c1y.toFixed(2)} ${c2x.toFixed(2)},${c2y.toFixed(2)} ${p2[0]},${p2[1]}`;
  }
  return d;
}

function niceMax(value: number) {
  if (value <= 0) return 1;
  const exp = Math.floor(Math.log10(value));
  const base = Math.pow(10, exp);
  const steps = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  for (const s of steps) if (value <= base * s) return base * s;
  return base * 10;
}

/* ------------------------------------------------------------------ */
/* Sparklines                                                          */
/* ------------------------------------------------------------------ */

export function Sparkline({
  data,
  color = "var(--positive)",
  height = 40,
  ariaLabel,
}: {
  data: number[];
  color?: string;
  height?: number;
  ariaLabel?: string;
}) {
  const id = useId().replace(/:/g, "");
  const w = 200;
  const h = 44;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const points: [number, number][] = data.map((v, i) => [
    (i / (data.length - 1)) * w,
    h - 6 - ((v - min) / span) * (h - 14),
  ]);
  const line = smoothPath(points);
  const area = `${line} L${w},${h} L0,${h} Z`;
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      style={{ width: "100%", height, overflow: "visible" }}
      role="img"
      aria-label={ariaLabel ?? "Trend sparkline"}
    >
      <defs>
        <linearGradient id={`sp-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#sp-${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      <circle cx={points[points.length - 1][0]} cy={points[points.length - 1][1]} r="2.4" fill={color} />
    </svg>
  );
}

export function BarSpark({ data, accent = "var(--accent)", ariaLabel }: { data: number[]; accent?: string; ariaLabel?: string }) {
  const max = Math.max(...data);
  return (
    <div className={styles.barSpark} role="img" aria-label={ariaLabel ?? "Weekly bar trend"}>
      {data.map((v, i) => (
        <span
          key={i}
          className={styles.bar}
          style={{
            height: `${Math.max(10, (v / max) * 100)}%`,
            background: i === data.length - 1 ? accent : "var(--surface-4)",
            boxShadow: i === data.length - 1 ? `0 0 8px ${accent}66` : undefined,
          }}
        />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Multi-series area chart with hover / keyboard inspection            */
/* ------------------------------------------------------------------ */

export type ChartSeries = {
  key: string;
  label: string;
  color: string;
  data: number[];
  area?: boolean;
  dashed?: boolean;
};

type AreaChartProps = {
  labels: string[];
  series: ChartSeries[];
  height?: number;
  format?: (n: number) => string;
  unit?: string;
  baseline?: { value: number; label: string };
  peak?: boolean;
  ariaLabel: string;
  tooltipCaption?: (index: number) => string;
};

export function AreaChart({
  labels,
  series,
  height = 236,
  format = (n) => String(n),
  unit,
  baseline,
  peak,
  ariaLabel,
  tooltipCaption,
}: AreaChartProps) {
  const id = useId().replace(/:/g, "");
  const [active, setActive] = useState<number | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const W = 720;
  const H = 250;
  const padL = 40;
  const padR = 8;
  const padT = 12;
  const padB = 10;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const max = useMemo(() => {
    const values = series.flatMap((s) => s.data);
    if (baseline) values.push(baseline.value);
    return niceMax(Math.max(...values) * 1.08);
  }, [series, baseline]);

  const xFor = (i: number) => padL + (i / Math.max(1, labels.length - 1)) * plotW;
  const yFor = (v: number) => padT + plotH - (v / max) * plotH;

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => ({ value: max * f, y: padT + plotH - f * plotH }));
  const peakIndex = useMemo(() => {
    const data = series[0]?.data ?? [];
    return data.reduce((best, v, i) => (v > data[best] ? i : best), 0);
  }, [series]);

  const onMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    const ratio = (event.clientX - rect.left) / rect.width;
    const raw = ratio * W;
    const idx = Math.round(((raw - padL) / plotW) * (labels.length - 1));
    setActive(Math.min(labels.length - 1, Math.max(0, idx)));
  };

  const onKey = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      setActive((v) => Math.min(labels.length - 1, (v ?? 0) + 1));
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      setActive((v) => Math.max(0, (v ?? labels.length - 1) - 1));
    } else if (event.key === "Home") {
      event.preventDefault();
      setActive(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActive(labels.length - 1);
    } else if (event.key === "Escape") {
      setActive(null);
    }
  };

  const activeX = active !== null ? xFor(active) : 0;
  const activeLeft = (activeX / W) * 100;
  const tipAnchor = Math.min(88, Math.max(12, activeLeft));

  return (
    <div className={styles.chartBlock}>
      <div
        ref={wrapRef}
        className={styles.chartWrap}
        style={{ height }}
        onPointerMove={onMove}
        onPointerLeave={() => setActive(null)}
        tabIndex={0}
        role="img"
        aria-label={`${ariaLabel}. Use left and right arrow keys to read values.`}
        onKeyDown={onKey}
        onFocus={() => setActive((v) => v ?? peakIndex)}
        onBlur={() => setActive(null)}
      >
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className={styles.svg} aria-hidden="true">
          <defs>
            {series.map((s, i) => (
              <linearGradient key={s.key} id={`ar-${id}-${i}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity="0.26" />
                <stop offset="80%" stopColor={s.color} stopOpacity="0.02" />
                <stop offset="100%" stopColor={s.color} stopOpacity="0" />
              </linearGradient>
            ))}
          </defs>

          {ticks.map((t) => (
            <g key={t.y}>
              <line x1={padL} x2={W - padR} y1={t.y} y2={t.y} stroke="var(--chart-grid)" strokeWidth="1" strokeDasharray="3 4" />
              <text x="0" y={t.y + 3} fill="var(--chart-axis)" fontSize="8.5" fontFamily="var(--font-mono)">
                {format(t.value)}
              </text>
            </g>
          ))}

          {baseline && (
            <line
              x1={padL}
              x2={W - padR}
              y1={yFor(baseline.value)}
              y2={yFor(baseline.value)}
              stroke="var(--chart-baseline)"
              strokeWidth="1"
              strokeDasharray="5 4"
            />
          )}

          {series.map((s, i) => {
            const pts: [number, number][] = s.data.map((v, idx) => [xFor(idx), yFor(v)]);
            const line = smoothPath(pts);
            return (
              <g key={s.key}>
                {s.area !== false && (
                  <path d={`${line} L${padL + plotW},${padT + plotH} L${padL},${padT + plotH} Z`} fill={`url(#ar-${id}-${i})`} />
                )}
                <path
                  d={line}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={i === 0 ? 2.2 : 1.8}
                  strokeDasharray={s.dashed ? "4 3" : undefined}
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              </g>
            );
          })}

          {peak && active === null && (
            <>
              <line x1={xFor(peakIndex)} x2={xFor(peakIndex)} y1={yFor(series[0].data[peakIndex])} y2={padT + plotH} stroke={series[0].color} strokeWidth="1" strokeDasharray="2 3" opacity="0.7" />
              <circle cx={xFor(peakIndex)} cy={yFor(series[0].data[peakIndex])} r="4" fill={series[0].color} stroke="var(--bg)" strokeWidth="2" />
            </>
          )}

          {active !== null && (
            <>
              <line x1={activeX} x2={activeX} y1={padT} y2={padT + plotH} stroke="var(--muted)" strokeWidth="1" strokeDasharray="3 3" opacity="0.75" />
              {series.map((s) => (
                <circle key={s.key} cx={activeX} cy={yFor(s.data[active])} r="3.4" fill={s.color} stroke="var(--bg)" strokeWidth="1.6" />
              ))}
            </>
          )}
        </svg>

        {active !== null && (
          <div className={styles.tooltip} style={{ left: `clamp(100px, ${tipAnchor}%, calc(100% - 100px))` }} role="presentation">
            <div className={styles.tipLabel}>
              <span>{labels[active]}</span>
              {tooltipCaption && <span className={styles.tipCaption}>{tooltipCaption(active)}</span>}
            </div>
            {series.map((s) => (
              <div className={styles.tipRow} key={s.key}>
                <span className={styles.tipName}>
                  <span className={styles.tipDot} style={{ background: s.color }} />
                  {s.label}
                </span>
                <strong>
                  {format(s.data[active])}
                  {unit ? <span className={styles.tipUnit}> {unit}</span> : null}
                </strong>
              </div>
            ))}
            {baseline && (
              <div className={styles.tipRow}>
                <span className={styles.tipName}>
                  <span className={styles.tipDot} style={{ background: "var(--chart-baseline)" }} />
                  {baseline.label}
                </span>
                <strong className={styles.tipMuted}>{format(baseline.value)}</strong>
              </div>
            )}
          </div>
        )}
      </div>
      <div className={styles.xAxis}>
        {labels.map((label, i) => (
          <span key={label} className={i === peakIndex && peak ? styles.xPeak : undefined}>
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Donut                                                               */
/* ------------------------------------------------------------------ */

export function Donut({
  segments,
  centerValue,
  centerLabel,
  size = 148,
}: {
  segments: { name: string; value: number; color: string }[];
  centerValue: string;
  centerLabel: string;
  size?: number;
}) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  return (
    <div className={styles.donut} style={{ width: size, height: size }} role="img" aria-label={`Distribution: ${segments.map((s) => `${s.name} ${Math.round((s.value / total) * 100)}%`).join(", ")}`}>
      <svg viewBox="0 0 100 100" className={styles.donutSvg}>
        <circle cx="50" cy="50" r={radius} fill="none" stroke="var(--chart-track)" strokeWidth="9.5" />
        {segments.map((s) => {
          const length = (s.value / total) * circumference;
          const dash = `${Math.max(length - 3, 2)} ${circumference - Math.max(length - 3, 2)}`;
          const el = (
            <circle
              key={s.name}
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke={s.color}
              strokeWidth="9.5"
              strokeDasharray={dash}
              strokeDashoffset={-offset}
              strokeLinecap="round"
            />
          );
          offset += length;
          return el;
        })}
      </svg>
      <div className={styles.donutCenter}>
        <strong>{centerValue}</strong>
        <span>{centerLabel}</span>
      </div>
    </div>
  );
}
