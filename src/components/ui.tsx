import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { MONTHS, n1 } from '../i18n/sv';
import type { YearRow } from '../data/aggregate';

/** Topic colours, as "r g b" triples defined in styles.css (so night mode can retint them). */
export type Tone = 'rain' | 'warm' | 'cold' | 'wind' | 'good';

export function Card(props: {
  title?: string;
  hint?: string;
  tone?: Tone;
  class?: string;
  style?: string;
  children: ComponentChildren;
  onClick?: () => void;
}) {
  return (
    <section class={`card ${props.class ?? ''} ${props.onClick ? 'clickable' : ''}`} style={props.style} onClick={props.onClick}>
      {(props.title || props.onClick) && (
        <div class="card-head">
          {props.title && (
            <h3>
              {props.tone && <i class={`dot t-${props.tone}`} />}
              {props.title}
            </h3>
          )}
          {props.hint && <span class="card-hint">{props.hint}</span>}
          {props.onClick && (
            <svg class="chev" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <path d="M6.5 3.5 12 9l-5.5 5.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          )}
        </div>
      )}
      {props.children}
    </section>
  );
}

/** A big number with a label, e.g. "Denna månad 42,3 mm". */
export function Stat(props: {
  label: string;
  value: string;
  unit?: string;
  sub?: string;
  big?: boolean;
  accent?: string;
  class?: string;
  children?: ComponentChildren;
}) {
  return (
    <div class={`stat ${props.big ? 'big' : ''} ${props.class ?? ''}`}>
      <div class="stat-label">{props.label}</div>
      <div class="stat-value" style={props.accent ? { color: props.accent } : undefined}>
        {props.value}
        {props.unit && props.value !== '–' && <span class="unit">{props.unit}</span>}
      </div>
      {props.sub && <div class="stat-sub">{props.sub}</div>}
      {props.children}
    </div>
  );
}

/**
 * Rows = years, columns = months + total. Cells are tinted by value (a quiet heat map)
 * so wet/dry or warm/cold months stand out without reading every number.
 *  - tone "rain"/"cold": shaded from zero.  - "wind": shaded between the table's min and max.
 *  - "temp": cyan below zero, orange above.
 */
export function YearMonthTable(props: {
  rows: YearRow[];
  totalLabel?: string;
  format?: (v: number | null) => string;
  onMonth?: (year: number, month1: number) => void;
  selected?: { year: number; month1: number };
  highlight?: 'max' | 'none';
  tone?: 'rain' | 'wind' | 'cold' | 'temp';
  footer?: { label: string; months: (number | null)[] };
}) {
  const fmt = props.format ?? n1;
  const tone = props.tone ?? 'rain';
  const all = props.rows.flatMap((r) => r.months).filter((v): v is number => v != null);
  const hiV = all.length ? Math.max(...all) : 0;
  const loV = all.length ? Math.min(...all) : 0;
  const maxAbs = Math.max(1e-9, ...all.map(Math.abs));
  const shade = (v: number | null): [string, number] => {
    if (v == null) return ['', 0];
    if (tone === 'temp') return [v < 0 ? 't-cold' : 't-warm', 0.05 + 0.4 * (Math.abs(v) / maxAbs)];
    if (tone === 'wind') return ['t-wind', 0.06 + 0.4 * (hiV > loV ? (v - loV) / (hiV - loV) : 0)];
    return [`t-${tone}`, v > 0 ? 0.05 + 0.5 * Math.pow(v / Math.max(hiV, 1e-9), 1.4) : 0];
  };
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
                  const [tc, a] = shade(v);
                  return (
                    <td
                      key={i}
                      class={`${v == null ? 'empty' : `heat ${tc}`} ${v != null && v === max && v > 0 ? 'hi' : ''} ${sel ? 'sel' : ''} ${props.onMonth && v != null ? 'clickable' : ''}`}
                      style={v == null ? undefined : `--a:${a.toFixed(3)}`}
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
        {props.footer && (
          <tfoot>
            <tr>
              <th>{props.footer.label}</th>
              {props.footer.months.map((v, i) => <td key={i}>{fmt(v)}</td>)}
              <td class="total" />
            </tr>
          </tfoot>
        )}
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
  const top = Math.max(0, ...props.values.map((v) => v ?? 0));
  const max = Math.max(1, top);
  const n = props.values.length;
  const bw = w / n;
  const barW = Math.max(2, Math.min(bw * 0.68, 48));
  const labelEvery = Math.max(1, Math.ceil((n * 34) / Math.max(w, 1)));
  const showVals = props.showValues && bw >= 30;
  const color = props.color ?? 'var(--rain)';
  return (
    <div ref={ref} class="chart-box">
    {w > 0 && <svg class="chart" width={w} height={h + 26} role="img">
      <line x1="0" x2={w} y1={h + 0.5} y2={h + 0.5} class="grid-line" />
      {props.values.map((v, i) => {
        const bh = Math.max(v ? 3 : 0, ((v ?? 0) / max) * (h - 22));
        const cx = i * bw + bw / 2;
        return (
          <g key={i}>
            {v != null && v > 0
              ? <rect x={cx - barW / 2} y={h - bh} width={barW} height={bh} rx={Math.min(4, barW / 3)} fill={color} opacity={v === top ? 1 : 0.7} />
              : v != null && <rect x={cx - barW / 2} y={h - 2} width={barW} height={2} rx={1} fill={color} opacity={0.22} />}
            {showVals && v != null && v > 0 && (
              <text x={cx} y={h - bh - 6} class={`bar-val ${v === top ? 'top' : ''}`} text-anchor="middle">{props.fmt ? props.fmt(v) : n1(v)}</text>
            )}
            {i % labelEvery === 0 && (
              <text x={cx} y={h + 20} class="axis" text-anchor="middle">{props.labels[i]}</text>
            )}
          </g>
        );
      })}
    </svg>}
    </div>
  );
}

/** Horizontal bars with the number written out: label · bar · value. For a handful of rows (e.g. years). */
export function HBars(props: { rows: { label: string; value: number | null }[]; fmt?: (v: number) => string; unit?: string; tone?: Tone }) {
  const max = Math.max(1e-9, ...props.rows.map((r) => r.value ?? 0));
  const fmt = props.fmt ?? n1;
  return (
    <div class="hbars">
      {props.rows.map((r) => (
        <div class="hbar" key={r.label}>
          <span class="hbar-label">{r.label}</span>
          <span class="hbar-track">
            <i class={`t-${props.tone ?? 'rain'}`} style={`width:${(((r.value ?? 0) / max) * 100).toFixed(1)}%`} />
          </span>
          <b class="hbar-val">
            {r.value == null ? '–' : fmt(r.value)}
            {props.unit && r.value != null && <span class="unit">{props.unit}</span>}
          </b>
        </div>
      ))}
    </div>
  );
}

let gradId = 0;

/** Simple SVG line chart for 24 h curves. */
export function Line(props: { points: [number, number | null][]; color?: string; height?: number; fmt?: (v: number) => string; label?: (ts: number) => string }) {
  const pts = props.points.filter((p): p is [number, number] => p[1] != null);
  const h = props.height ?? 120;
  const [ref, w] = useWidth();
  const id = useRef(`lg${++gradId}`).current;
  if (pts.length < 2) return <div ref={ref} class="muted">Ingen data</div>;
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const lo = Math.min(...ys), hi = Math.max(...ys);
  let y0 = lo, y1 = hi;
  if (y1 - y0 < 1) { y0 -= 0.5; y1 += 0.5; }
  const plotW = Math.max(10, w - 90); // room on the right for min/max labels
  const X = (x: number) => ((x - x0) / (x1 - x0)) * plotW;
  const Y = (y: number) => 10 + (1 - (y - y0) / (y1 - y0)) * (h - 22);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('');
  const fmt = props.fmt ?? n1;
  const color = props.color ?? 'var(--accent)';
  const ticks = props.label ? [0, 0.25, 0.5, 0.75, 1].map((f) => x0 + f * (x1 - x0)) : [];
  const last = pts[pts.length - 1];
  const yHi = Y(hi), yLo = Y(lo);
  // Keep the two labels apart when the curve is almost flat.
  const labHi = yHi + 5, labLo = Math.max(yLo + 5, labHi + 18);
  return (
    <div ref={ref} class="chart-box">
    {w > 0 && <svg class="chart" width={w} height={h + 24} role="img">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color={color} stop-opacity="0.3" />
          <stop offset="1" stop-color={color} stop-opacity="0" />
        </linearGradient>
      </defs>
      <line x1="0" x2={plotW} y1={yHi} y2={yHi} class="grid-line dashed" />
      <line x1="0" x2={plotW} y1={yLo} y2={yLo} class="grid-line dashed" />
      <line x1="0" x2={plotW} y1={h + 0.5} y2={h + 0.5} class="grid-line" />
      <path d={`${d}L${X(last[0]).toFixed(1)},${h}L0,${h}Z`} fill={`url(#${id})`} />
      <path d={d} fill="none" stroke={color} stroke-width="3" stroke-linejoin="round" stroke-linecap="round" />
      <circle cx={X(last[0])} cy={Y(last[1])} r="5" fill={color} class="end-dot" />
      <text x={w} y={labHi} class="axis" text-anchor="end">max <tspan class="axis-val">{fmt(hi)}</tspan></text>
      <text x={w} y={labLo} class="axis" text-anchor="end">min <tspan class="axis-val">{fmt(lo)}</tspan></text>
      {ticks.map((t, i) => (
        <text key={t} x={X(t)} y={h + 20} class="axis" text-anchor={i === 0 ? 'start' : i === ticks.length - 1 ? 'end' : 'middle'}>{props.label!(t)}</text>
      ))}
    </svg>}
    </div>
  );
}

/**
 * Compass rose. The marker sits on the rim where the wind comes FROM and points
 * inwards (the way the wind blows). The centre shows the direction in letters.
 */
export function Compass(props: { deg?: number; size?: number; label?: string; sub?: string }) {
  const s = props.size ?? 160;
  const ok = props.deg != null && props.deg >= 0;
  const ticks = Array.from({ length: 24 }, (_, i) => i * 15);
  return (
    <svg width={s} height={s} viewBox="-64 -64 128 128" class="compass" role="img">
      <circle r="44" class="ring" />
      {ticks.map((a) => (
        <line key={a} y1={a % 90 === 0 ? -37 : -40} y2="-44" class={a % 90 === 0 ? 'tick major' : 'tick'} transform={`rotate(${a})`} />
      ))}
      <text y="-51" class="pt north">N</text>
      <text x="55" y="4" class="pt">O</text>
      <text y="59.5" class="pt">S</text>
      <text x="-55" y="4" class="pt">V</text>
      {ok && (
        <g transform={`rotate(${props.deg})`} class="needle">
          <path d="M0,-25 L8.5,-43 Q0,-39.5 -8.5,-43 Z" />
        </g>
      )}
      <text y={props.sub ? 3 : 6.5} class="c-label">{ok ? props.label : '–'}</text>
      {ok && props.sub && <text y="17" class="c-sub">{props.sub}</text>}
    </svg>
  );
}

/** CO₂ scale 400–2000 ppm: green < 1000, yellow < 1500, red above. */
export function Co2Meter(props: { value?: number }) {
  const v = props.value;
  if (v == null) return null;
  const pos = Math.min(1, Math.max(0, (v - 400) / 1600)) * 100;
  const zone = v < 1000 ? 0 : v < 1500 ? 1 : 2;
  return (
    <div class="meter" aria-hidden="true">
      <i class={`m-good ${zone === 0 ? 'on' : ''}`} style="flex:600" />
      <i class={`m-warn ${zone === 1 ? 'on' : ''}`} style="flex:500" />
      <i class={`m-bad ${zone === 2 ? 'on' : ''}`} style="flex:500" />
      <b style={`left:${pos.toFixed(1)}%`} />
    </div>
  );
}
