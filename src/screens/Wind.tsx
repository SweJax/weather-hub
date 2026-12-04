import { useMemo } from 'preact/hooks';
import type { WeatherData } from '../data/store';
import { extremes, yearMonthMax, type Daily } from '../data/aggregate';
import { todayKey, weekStart, monthStart, yearStart, addDays } from '../data/dates';
import { Card, Stat, YearMonthTable, WindArrow, Bars } from '../components/ui';
import { n1, ms, time, compass, dayLabel } from '../i18n/sv';

export function Wind({ d }: { d: WeatherData }) {
  const today = todayKey(d.tz);
  const w = d.live.wind;
  const gust = d.daily.gust;
  const gustMs: Daily = useMemo(() => Object.fromEntries(Object.entries(gust).map(([k, v]) => [k, v / 3.6])), [gust]);
  const rows = useMemo(() => yearMonthMax(gustMs), [gustMs]);
  const wk = extremes(gustMs, weekStart(today), today).max;
  const mo = extremes(gustMs, monthStart(today), today).max;
  const yr = extremes(gustMs, yearStart(today), today).max;
  const days = Array.from({ length: 30 }, (_, i) => addDays(today, i - 29));

  return (
    <div class="stack">
      <Card>
        <div class="row between wrap">
          <div class="stats8 flex1">
            <Stat label="Medelvind" value={n1(ms(w?.WindStrength))} unit="m/s" big />
            <Stat label="Byar just nu" value={n1(ms(w?.GustStrength))} unit="m/s" big />
            <Stat label="Riktning" value={`${compass(w?.WindAngle)}`} sub={w?.WindAngle != null ? `${w.WindAngle}°` : undefined} />
            <Stat label="Max by idag" value={n1(ms(w?.max_wind_str))} unit="m/s" sub={time(w?.date_max_wind_str, d.tz)} />
            <Stat label="Max by denna vecka" value={n1(wk?.value)} unit="m/s" sub={wk ? dayLabel(wk.key) : undefined} />
            <Stat label="Max by denna månad" value={n1(mo?.value)} unit="m/s" sub={mo ? dayLabel(mo.key) : undefined} />
            <Stat label="Max by i år" value={n1(yr?.value)} unit="m/s" sub={yr ? dayLabel(yr.key) : undefined} />
          </div>
          <WindArrow deg={w?.WindAngle} size={160} />
        </div>
      </Card>
      <Card title="Starkaste by per dag, senaste 30 dagarna (m/s)">
        <Bars values={days.map((k) => gustMs[k] ?? null)} labels={days.map((k) => String(+k.slice(8)))} color="var(--accent)" showValues fmt={(v) => n1(v)} />
      </Card>
      <Card title="Starkaste by per månad (m/s)">
        <YearMonthTable rows={rows} totalLabel="Årsmax" />
      </Card>
    </div>
  );
}
