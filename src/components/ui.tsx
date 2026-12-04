import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { MONTHS, n1 } from '../i18n/sv';
import type { YearRow } from '../data/aggregate';

export function Card(props: { title?: string; class?: string; children: ComponentChildren; onClick?: () => void }) {
  return (
    <section class={`card ${props.class ?? ''} ${props.onClick ? 'clickable' : ''}`} onClick={props.onClick}>
      {props.title && <h3>{props.title}</h3>}
      {props.children}
    </section>
  );
}

/** A big number with a label, e.g. "Denna månad 42,3 mm". */
export function Stat(props: { label: string; value: string; unit?: string; sub?: string; big?: boolean; accent?: string }) {
  return (
    <div class={`stat ${props.big ? 'big' : ''}`}>
      <div class="stat-label">{props.label}</div>
      <div class="stat-value" style={props.accent ? { color: props.accent } : undefined}>
        {props.value}
        {props.unit && props.value !== '–' && <span class="unit">{props.unit}</span>}
      </div>
      {props.sub && <div class="stat-sub">{props.sub}</div>}
    </div>
  );
}

/** Rows = years, columns = months + total. Highlights the highest month per year. */
export function YearMonthTable(props: {
  rows: YearRow[];
  totalLabel?: string;
  format?: (v: number | null) => string;
  onMonth?: (year: number, month1: number) => void;
  selected?: { year: number; month1: number };
  highlight?: 'max' | 'none';
}) {
  const fmt = props.format ?? n1;
  return (
    <div class="table-wrap">
      <table class="ym">
        <thead>
          <tr>
            <th>År</th>
            {MONTHS.map((m) => <th key={m}>{m}</th>)}
            <th class="total">{props.totalLabel ?? 'Totalt'}</th>
          </tr>
        </thead>
        <tbody>
          {props.rows.map((r) => {
            const max = props.highlight === 'none' ? null : Math.max(...r.months.map((v) => v ?? -Infinity));
            return (
              <tr key={r.year}>
                <th>{r.year}</th>
                {r.months.map((v, i) => {
                  const sel = props.selected?.year === r.year && props.selected?.month1 === i + 1;
                  return (
                    <td
                      key={i}
                      class={`${v != null && v === max && v > 0 ? 'hi' : ''} ${sel ? 'sel' : ''} ${props.onMonth && v != null ? 'clickable' : ''}`}
                      onClick={() => v != null && props.onMonth?.(r.year, i + 1)}
                    >
                      {fmt(v)}
                    </td>
                  );
                })}
                <td class="total">{fmt(r.total)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Tracks an element's pixel width so chart text keeps a constant size. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** Simple SVG bar chart. Numbers are on screen elsewhere; this is just for shape. */
export function Bars(props: { values: (number | null)[]; labels: string[]; color?: string; height?: number; showValues?: boolean; fmt?: (v: number) => string }) {
  const h = props.height ?? 140;
  const [ref, w] = useWidth();
  const max = Math.max(1, ...props.values.map((v) => v ?? 0));
  const bw = w / props.values.length;
  const labelEvery = Math.max(1, Math.ceil((props.values.length * 34) / Math.max(w, 1)));
  const showVals = props.showValues && bw >= 26;
  return (
    <div ref={ref} class="chart-box">
    {w > 0 && <svg class="chart" width={w} height={h + 24} role="img">
      {props.values.map((v, i) => {
        const bh = ((v ?? 0) / max) * (h - 18);
        return (
          <g key={i}>
            <rect x={i * bw + bw * 0.15} y={h - bh} width={bw * 0.7} height={bh} rx={3} fill={props.color ?? 'var(--rain)'} />
            {showVals && v != null && v > 0 && (
              <text x={i * bw + bw / 2} y={h - bh - 4} class="bar-val" text-anchor="middle">{props.fmt ? props.fmt(v) : n1(v)}</text>
            )}
            {i % labelEvery === 0 && (
              <text x={i * bw + bw / 2} y={h + 18} class="axis" text-anchor="middle">{props.labels[i]}</text>
            )}
          </g>
        );
      })}
    </svg>}
    </div>
  );
}

/** Simple SVG line chart for 24 h curves. */
export function Line(props: { points: [number, number | null][]; color?: string; height?: number; fmt?: (v: number) => string; label?: (ts: number) => string }) {
  const pts = props.points.filter((p): p is [number, number] => p[1] != null);
  const h = props.height ?? 120;
  const [ref, w] = useWidth();
  if (pts.length < 2) return <div ref={ref} class="muted">Ingen data</div>;
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  let y0 = Math.min(...ys), y1 = Math.max(...ys);
  if (y1 - y0 < 1) { y0 -= 0.5; y1 += 0.5; }
  const plotW = w - 70; // room on the right for min/max labels
  const X = (x: number) => ((x - x0) / (x1 - x0)) * plotW;
  const Y = (y: number) => 10 + (1 - (y - y0) / (y1 - y0)) * (h - 20);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('');
  const fmt = props.fmt ?? n1;
  const ticks = props.label ? [0, 0.25, 0.5, 0.75, 1].map((f) => x0 + f * (x1 - x0)) : [];
  return (
    <div ref={ref} class="chart-box">
    {w > 0 && <svg class="chart" width={w} height={h + 22} role="img">
      <path d={`${d}L${plotW},${h}L0,${h}Z`} fill={props.color ?? 'var(--accent)'} opacity="0.12" />
      <path d={d} fill="none" stroke={props.color ?? 'var(--accent)'} stroke-width="3" vector-effect="non-scaling-stroke" />
      <text x={w - 4} y="18" class="axis" text-anchor="end">max {fmt(Math.max(...ys))}</text>
      <text x={w - 4} y={h - 6} class="axis" text-anchor="end">min {fmt(Math.min(...ys))}</text>
      {ticks.map((t, i) => (
        <text key={t} x={X(t)} y={h + 18} class="axis" text-anchor={i === 0 ? 'start' : i === ticks.length - 1 ? 'end' : 'middle'}>{props.label!(t)}</text>
      ))}
    </svg>}
    </div>
  );
}

export function WindArrow(props: { deg?: number; size?: number }) {
  const s = props.size ?? 64;
  if (props.deg == null || props.deg < 0) return null;
  // Arrow points where the wind blows TO (from deg + 180).
  return (
    <svg width={s} height={s} viewBox="-50 -50 100 100" class="wind-arrow">
      <circle r="46" fill="none" stroke="var(--line)" stroke-width="3" />
      <text y="-32" text-anchor="middle" class="axis">N</text>
      <g transform={`rotate(${props.deg + 180})`}>
        <path d="M0,-30 L12,8 L0,0 L-12,8 Z" fill="var(--accent)" />
      </g>
    </svg>
  );
}
