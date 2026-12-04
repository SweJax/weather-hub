import { useState, useMemo } from 'preact/hooks';
import type { WeatherData } from '../data/store';
import { rainPeriods, yearMonthSums, monthDetail, sumRange, countDays } from '../data/aggregate';
import { todayKey, isoWeek, addDays, yearStart } from '../data/dates';
import { Card, Stat, YearMonthTable, Bars } from '../components/ui';
import { n1, mm, MONTHS, MONTHS_LONG, dayLabel, time } from '../i18n/sv';

function diff(a: number | null, b: number | null) {
  if (a == null || b == null) return undefined;
  const d = a - b;
  return `${d >= 0 ? '+' : '−'}${n1(Math.abs(d))} mm mot i fjol`;
}

export function Rain({ d }: { d: WeatherData }) {
  const today = todayKey(d.tz);
  const rain = d.daily.rain;
  const p = rainPeriods(rain, today);
  const rows = useMemo(() => yearMonthSums(rain), [rain]);
  const [sel, setSel] = useState({ year: +today.slice(0, 4), month1: +today.slice(5, 7) });
  const md = monthDetail(rain, sel.year, sel.month1);
  const [from, setFrom] = useState(addDays(today, -29));
  const [to, setTo] = useState(today);
  const rangeSum = from <= to ? sumRange(rain, from, to) : null;
  const rainDaysYear = countDays(rain, yearStart(today), today, (v) => v >= 1);

  return (
    <div class="stack">
      <Card>
        <div class="stats8">
          <Stat label="Idag" value={n1(p.today)} unit="mm" big accent="var(--rain)" sub={d.live.rain?.sum_rain_1 != null ? `Senaste timmen ${mm(d.live.rain.sum_rain_1)}` : undefined} />
          <Stat label="Igår" value={n1(p.yesterday)} unit="mm" />
          <Stat label={`Denna vecka (v${isoWeek(today)})`} value={n1(p.thisWeek)} unit="mm" />
          <Stat label="Förra veckan" value={n1(p.lastWeek)} unit="mm" />
          <Stat label={`${cap(MONTHS_LONG[+today.slice(5, 7) - 1])}`} value={n1(p.thisMonth)} unit="mm" />
          <Stat label="Förra månaden" value={n1(p.lastMonth)} unit="mm" />
          <Stat label={`Hittills ${today.slice(0, 4)}`} value={n1(p.thisYear)} unit="mm" sub={diff(p.thisYear, p.lastYearToDate)} />
          <Stat label={`Hela ${+today.slice(0, 4) - 1}`} value={n1(p.lastYear)} unit="mm" sub={`${rainDaysYear} regndagar i år (≥1 mm)`} />
        </div>
      </Card>

      <Card title="Regn per månad (mm) – tryck på en månad för dagarna">
        <YearMonthTable rows={rows} onMonth={(year, month1) => setSel({ year, month1 })} selected={sel} />
      </Card>

      <div class="grid two">
        <Card title={`${cap(MONTHS_LONG[sel.month1 - 1])} ${sel.year}`}>
          <div class="row gap wrap">
            <Stat label="Totalt" value={n1(md.total)} unit="mm" big accent="var(--rain)" />
            <Stat label="Regndagar (≥1 mm)" value={String(md.rainDays)} />
            <Stat label="Blötaste dagen" value={md.wettest ? n1(md.wettest.value) : '–'} unit="mm" sub={md.wettest ? dayLabel(md.wettest.key) : undefined} />
          </div>
          <Bars values={md.days.map((x) => x.value)} labels={md.days.map((x) => String(+x.key.slice(8)))} showValues={md.days.length <= 31} />
          <div class="daylist">
            {md.days.filter((x) => x.value != null && x.value > 0).map((x) => (
              <div key={x.key} class="dayrow"><span>{dayLabel(x.key)}</span><b>{mm(x.value)}</b></div>
            ))}
          </div>
        </Card>

        <div class="stack">
          <Card title="Valfri period">
            <div class="row gap wrap">
              <label>Från <input type="date" value={from} max={today} onInput={(e) => setFrom((e.target as HTMLInputElement).value)} /></label>
              <label>Till <input type="date" value={to} max={today} onInput={(e) => setTo((e.target as HTMLInputElement).value)} /></label>
            </div>
            <Stat label={`${dayLabel(from, true)} – ${dayLabel(to, true)}`} value={n1(rangeSum)} unit="mm" big accent="var(--rain)" />
            <div class="row gap wrap quick">
              <button onClick={() => { setFrom(addDays(today, -6)); setTo(today); }}>7 dagar</button>
              <button onClick={() => { setFrom(addDays(today, -29)); setTo(today); }}>30 dagar</button>
              <button onClick={() => { setFrom(addDays(today, -89)); setTo(today); }}>90 dagar</button>
              <button onClick={() => { setFrom(yearStart(today)); setTo(today); }}>I år</button>
            </div>
          </Card>
          <Card title="Senaste dygnet per timme">
            <Bars
              values={d.hourly.rain.map(([, v]) => v)}
              labels={d.hourly.rain.map(([t]) => time(t - 1800, d.tz).slice(0, 2))}
              height={110}
            />
          </Card>
          <Card title="Årstotal">
            <Bars values={[...rows].reverse().map((r) => r.total)} labels={[...rows].reverse().map((r) => String(r.year))} showValues fmt={(v) => n1(v)} height={110} />
            <div class="muted small">Månadsmedel alla år: {MONTHS.map((m, i) => {
              const vals = rows.map((r) => r.months[i]).filter((v): v is number => v != null);
              return `${m} ${vals.length ? n1(vals.reduce((a, b) => a + b, 0) / vals.length) : '–'}`;
            }).join(' · ')}</div>
          </Card>
        </div>
      </div>
    </div>
  );
}

export function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
