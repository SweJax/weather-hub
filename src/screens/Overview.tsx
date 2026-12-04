import type { WeatherData } from '../data/store';
import { rainPeriods } from '../data/aggregate';
import { todayKey } from '../data/dates';
import { Card, Stat, WindArrow, Line } from '../components/ui';
import { n1, n0, mm, ms, time, compass, trendArrow } from '../i18n/sv';

export function co2Color(v?: number) {
  if (v == null) return undefined;
  return v < 1000 ? 'var(--good)' : v < 1500 ? 'var(--warn)' : 'var(--bad)';
}

export function Overview({ d, go }: { d: WeatherData; go: (s: string) => void }) {
  const { outdoor: o, indoor: i, rain: r, wind: w } = d.live;
  const today = todayKey(d.tz);
  const rp = rainPeriods(d.daily.rain, today);
  return (
    <div class="grid overview">
      <Card class="span2 outdoor" onClick={() => go('temp')}>
        <div class="row between">
          <div>
            <div class="stat-label">Ute just nu</div>
            <div class="hero">
              {n1(o?.Temperature)}
              <span class="unit">°C</span>
              <span class="trend">{trendArrow(o?.temp_trend)}</span>
            </div>
            <div class="row gap">
              <span class="cold">↓ {n1(o?.min_temp)}° <small>{time(o?.date_min_temp, d.tz)}</small></span>
              <span class="warm">↑ {n1(o?.max_temp)}° <small>{time(o?.date_max_temp, d.tz)}</small></span>
            </div>
          </div>
          <div class="col right">
            <Stat label="Luftfuktighet" value={n0(o?.Humidity)} unit="%" />
            <Stat label="Lufttryck" value={n0(i?.Pressure)} unit={` hPa ${trendArrow(i?.pressure_trend)}`} />
          </div>
        </div>
        <Line points={d.hourly.outTemp} color="var(--warm)" height={90} label={(t) => time(t, d.tz)} />
      </Card>

      <Card title="Vind" onClick={() => go('wind')}>
        <div class="row between">
          <div>
            <Stat label="Medelvind" value={n1(ms(w?.WindStrength))} unit="m/s" big />
            <Stat label="Byar" value={n1(ms(w?.GustStrength))} unit="m/s" />
          </div>
          <div class="col center">
            <WindArrow deg={w?.WindAngle} size={96} />
            <div class="stat-label">{compass(w?.WindAngle)}</div>
          </div>
        </div>
        <div class="stat-sub">Max i dag {n1(ms(w?.max_wind_str))} m/s {time(w?.date_max_wind_str, d.tz)}</div>
      </Card>

      <Card title="Regn" class="span2 rain" onClick={() => go('rain')}>
        <div class="stats6">
          <Stat label="Senaste timmen" value={n1(r?.sum_rain_1)} unit="mm" />
          <Stat label="Idag" value={n1(rp.today)} unit="mm" big accent="var(--rain)" />
          <Stat label="Igår" value={n1(rp.yesterday)} unit="mm" />
          <Stat label="Denna vecka" value={n1(rp.thisWeek)} unit="mm" />
          <Stat label="Denna månad" value={n1(rp.thisMonth)} unit="mm" />
          <Stat label="I år" value={n1(rp.thisYear)} unit="mm" sub={`I fjol samma datum: ${mm(rp.lastYearToDate)}`} />
        </div>
      </Card>

      <Card title="Inomhus" onClick={() => go('indoor')}>
        <Stat label="Temperatur" value={n1(i?.Temperature)} unit="°C" big />
        <div class="row gap">
          <Stat label="CO₂" value={n0(i?.CO2)} unit="ppm" accent={co2Color(i?.CO2)} />
          <Stat label="Fukt" value={n0(i?.Humidity)} unit="%" />
        </div>
      </Card>
    </div>
  );
}
