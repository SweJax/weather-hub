import { useMemo, useState } from 'preact/hooks';
import type { WeatherData } from '../data/store';
import { tempYearMonth, extremes, countDays } from '../data/aggregate';
import { todayKey, yearStart, monthStart, addDays } from '../data/dates';
import { Card, Stat, YearMonthTable, Line } from '../components/ui';
import { n1, dayLabel, time } from '../i18n/sv';

type Mode = 'mean' | 'min' | 'max' | 'frostDays';
const MODES: [Mode, string][] = [['mean', 'Medel'], ['min', 'Lägsta'], ['max', 'Högsta'], ['frostDays', 'Frostdagar']];

export function Temperature({ d }: { d: WeatherData }) {
  const today = todayKey(d.tz);
  const o = d.live.outdoor;
  const [mode, setMode] = useState<Mode>('mean');
  const rows = useMemo(() => tempYearMonth(d.daily.tmin, d.daily.tmax), [d.daily.tmin, d.daily.tmax]);
  const ys = yearStart(today);
  const hot = extremes(d.daily.tmax, ys, today).max;
  const cold = extremes(d.daily.tmin, ys, today).min;
  const hotM = extremes(d.daily.tmax, monthStart(today), today).max;
  const coldM = extremes(d.daily.tmin, monthStart(today), today).min;
  const frost = countDays(d.daily.tmin, ys, today, (v) => v < 0);
  const summer = countDays(d.daily.tmax, ys, today, (v) => v >= 25);
  const week = extremes(d.daily.tmin, addDays(today, -6), today).min;

  const tableRows = rows.map((r) => {
    const months = r.months.map((m) => (mode === 'frostDays' ? (m.mean == null && m.min == null ? null : m.frostDays) : m[mode]));
    const present = months.filter((v): v is number => v != null);
    const total = !present.length ? null
      : mode === 'mean' ? Math.round((present.reduce((a, b) => a + b, 0) / present.length) * 10) / 10
      : mode === 'min' ? Math.min(...present)
      : mode === 'max' ? Math.max(...present)
      : present.reduce((a, b) => a + b, 0);
    return { year: r.year, months, total };
  });

  return (
    <div class="stack">
      <div class="tiles t4">
          <Stat label="Just nu" value={n1(o?.Temperature)} unit="°C" big />
          <Stat label="Lägst idag" value={n1(o?.min_temp)} unit="°C" sub={time(o?.date_min_temp, d.tz)} accent="var(--cold)" />
          <Stat label="Högst idag" value={n1(o?.max_temp)} unit="°C" sub={time(o?.date_max_temp, d.tz)} accent="var(--warm)" />
          <Stat label="Lägst senaste 7 d" value={n1(week?.value)} unit="°C" sub={week ? dayLabel(week.key) : undefined} />
          <Stat label="Högst denna månad" value={n1(hotM?.value)} unit="°C" sub={hotM ? dayLabel(hotM.key) : undefined} />
          <Stat label="Lägst denna månad" value={n1(coldM?.value)} unit="°C" sub={coldM ? dayLabel(coldM.key) : undefined} />
          <Stat label="Varmast i år" value={n1(hot?.value)} unit="°C" sub={hot ? `${dayLabel(hot.key)} · ${summer} sommardagar` : undefined} accent="var(--warm)" />
          <Stat label="Kallast i år" value={n1(cold?.value)} unit="°C" sub={cold ? `${dayLabel(cold.key)} · ${frost} frostdagar` : undefined} accent="var(--cold)" />
      </div>
      <Card title="Senaste dygnet" tone="warm" hint="°C">
        <Line points={d.hourly.outTemp} color="var(--warm)" height={150} label={(t) => time(t, d.tz)} />
      </Card>
      <Card title="Temperatur per månad" tone="warm" hint={mode === 'frostDays' ? 'antal dagar' : '°C'}>
        <div class="seg">
          {MODES.map(([m, l]) => <button key={m} class={mode === m ? 'on' : ''} onClick={() => setMode(m)}>{l}</button>)}
        </div>
        <YearMonthTable
          rows={tableRows}
          highlight="none"
          tone={mode === 'frostDays' ? 'cold' : 'temp'}
          totalLabel={mode === 'mean' ? 'År' : mode === 'frostDays' ? 'Summa' : 'År'}
          format={mode === 'frostDays' ? (v) => (v == null ? '–' : String(v)) : n1}
        />
        <div class="note">Medel = medel av dygnets lägsta och högsta. Frostdag = lägsta under 0 °C. Sommardag = högsta minst 25 °C.</div>
      </Card>
    </div>
  );
}
