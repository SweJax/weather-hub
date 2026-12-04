import type { WeatherData } from '../data/store';
import { rainPeriods } from '../data/aggregate';
import { todayKey } from '../data/dates';
import { Card, Stat, Compass, Line, Co2Meter } from '../components/ui';
import { n1, n0, mm, ms, time, compass, trendArrow } from '../i18n/sv';

export function co2Color(v?: number) {
  if (v == null) return undefined;
  return v < 1000 ? 'var(--good)' : v < 1500 ? 'var(--warn)' : 'var(--bad)';
}
export function co2Text(v?: number) {
  if (v == null) return undefined;
  return v < 1000 ? 'Bra luft' : v < 1500 ? 'Vädra gärna' : 'Vädra nu';
}

/** Temperature -> "r g b" for the soft glow behind the outdoor reading (icy blue … amber … red). */
const MOOD: [number, number[]][] = [
  [-15, [125, 150, 255]], [0, [80, 185, 245]], [10, [80, 205, 180]],
  [18, [240, 195, 95]], [25, [255, 150, 70]], [32, [255, 105, 85]],
];
function moodRgb(t?: number) {
  if (t == null) return '120 140 170';
  if (t <= MOOD[0][0]) return MOOD[0][1].join(' ');
  for (let k = 1; k < MOOD.length; k++) {
    const [t1, c1] = MOOD[k];
    if (t <= t1) {
      const [t0, c0] = MOOD[k - 1];
      const f = (t - t0) / (t1 - t0);
      return c0.map((c, j) => Math.round(c + (c1[j] - c) * f)).join(' ');
    }
  }
  return MOOD[MOOD.length - 1][1].join(' ');
}

export function Overview({ d, go }: { d: WeatherData; go: (s: string) => void }) {
  const { outdoor: o, indoor: i, rain: r, wind: w } = d.live;
  const today = todayKey(d.tz);
  const rp = rainPeriods(d.daily.rain, today);
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: d.tz, hour: '2-digit', hourCycle: 'h23' }).format(Date.now()));
  const dark = hour < 7 || hour >= 20;
  const tTrend = trendArrow(o?.temp_trend);
  return (
    <div class="overview">
      <Card
        title="Ute just nu"
        tone="warm"
        class={`outdoor ${dark ? 'dark' : 'day'}`}
        style={`--mood:${moodRgb(o?.Temperature)}`}
        onClick={() => go('temp')}
      >
        <div class="out-top">
          <div>
            <div class="hero">
              {n1(o?.Temperature)}
              <span class="hero-side">
                <span class="unit">°C</span>
                {tTrend && <span class="trend">{tTrend}</span>}
              </span>
            </div>
            <div class="chips">
              <span class="chip t-cold"><b>↓ {n1(o?.min_temp)}°</b><small>{time(o?.date_min_temp, d.tz)}</small></span>
              <span class="chip t-warm"><b>↑ {n1(o?.max_temp)}°</b><small>{time(o?.date_max_temp, d.tz)}</small></span>
            </div>
          </div>
          <div class="out-side">
            <Stat label="Luftfuktighet" value={n0(o?.Humidity)} unit="%" />
            <Stat label="Lufttryck" value={n0(i?.Pressure)} unit={` hPa ${trendArrow(i?.pressure_trend)}`} />
          </div>
        </div>
        <Line points={d.hourly.outTemp} color="var(--warm)" height={76} label={(t) => time(t, d.tz)} />
      </Card>

      <Card title="Vind" tone="wind" class="wind" onClick={() => go('wind')}>
        <div class="wind-body">
          <div class="col">
            <Stat label="Medelvind" value={n1(ms(w?.WindStrength))} unit="m/s" big />
            <Stat label="Byar" value={n1(ms(w?.GustStrength))} unit="m/s" />
          </div>
          <Compass deg={w?.WindAngle} size={196} label={compass(w?.WindAngle)} />
        </div>
        <div class="foot">
          <span>Max i dag</span>
          <b>{n1(ms(w?.max_wind_str))} m/s</b>
          <span>{time(w?.date_max_wind_str, d.tz)}</span>
        </div>
      </Card>

      <Card title="Regn" tone="rain" class="rain" onClick={() => go('rain')}>
        <div class="rain-body">
          <div class="rain-today">
            <Stat label="Idag" value={n1(rp.today)} unit="mm" big accent="var(--rain)" />
            <Stat class="inline" label="Senaste timmen" value={n1(r?.sum_rain_1)} unit="mm" />
          </div>
          <div class="rain-grid">
            <Stat label="Igår" value={n1(rp.yesterday)} unit="mm" />
            <Stat label="Denna vecka" value={n1(rp.thisWeek)} unit="mm" />
            <Stat label="Denna månad" value={n1(rp.thisMonth)} unit="mm" />
            <Stat label="I år" value={n1(rp.thisYear)} unit="mm" sub={`I fjol samma datum: ${mm(rp.lastYearToDate).replace(' mm', '\u00a0mm')}`} />
          </div>
        </div>
      </Card>

      <Card title="Inomhus" tone="good" class="indoor" onClick={() => go('indoor')}>
        <div class="row between top">
          <Stat label="Temperatur" value={n1(i?.Temperature)} unit="°C" big />
          <Stat label="Luftfuktighet" value={n0(i?.Humidity)} unit="%" class="right" />
        </div>
        <div class="co2">
          <div class="row between">
            <Stat label="CO₂" value={n0(i?.CO2)} unit="ppm" accent={co2Color(i?.CO2)} />
            <span class="co2-text" style={{ color: co2Color(i?.CO2) }}>{co2Text(i?.CO2)}</span>
          </div>
          <Co2Meter value={i?.CO2} />
        </div>
      </Card>
    </div>
  );
}
