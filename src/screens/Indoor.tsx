import type { WeatherData } from '../data/store';
import { Card, Stat, Line } from '../components/ui';
import { n1, n0, time, trendArrow } from '../i18n/sv';
import { co2Color } from './Overview';

export function Indoor({ d }: { d: WeatherData }) {
  const i = d.live.indoor;
  const lbl = (t: number) => time(t, d.tz);
  return (
    <div class="stack">
      <Card>
        <div class="stats6">
          <Stat label="Temperatur" value={n1(i?.Temperature)} unit="°C" big sub={`${n1(i?.min_temp)}–${n1(i?.max_temp)} °C idag`} />
          <Stat label="Luftfuktighet" value={n0(i?.Humidity)} unit="%" />
          <Stat label="CO₂" value={n0(i?.CO2)} unit="ppm" accent={co2Color(i?.CO2)} sub={i?.CO2 == null ? undefined : i.CO2 < 1000 ? 'Bra luft' : i.CO2 < 1500 ? 'Vädra gärna' : 'Vädra nu'} />
          <Stat label="Ljud" value={n0(i?.Noise)} unit="dB" />
          <Stat label="Lufttryck" value={n0(i?.Pressure)} unit="hPa" sub={trendArrow(i?.pressure_trend)} />
        </div>
      </Card>
      <div class="grid three">
        <Card title="Temperatur, senaste dygnet"><Line points={d.hourly.inTemp} color="var(--warm)" label={lbl} /></Card>
        <Card title="CO₂, senaste dygnet"><Line points={d.hourly.co2} color="var(--good)" fmt={(v) => n0(v)} label={lbl} /></Card>
        <Card title="Luftfuktighet, senaste dygnet"><Line points={d.hourly.inHum} color="var(--rain)" fmt={(v) => n0(v)} label={lbl} /></Card>
      </div>
    </div>
  );
}
