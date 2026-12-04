import type { WeatherData } from '../data/store';
import { Card, Stat, Line, Co2Meter } from '../components/ui';
import { n1, n0, time, trendArrow } from '../i18n/sv';
import { co2Color, co2Text } from './Overview';

export function Indoor({ d }: { d: WeatherData }) {
  const i = d.live.indoor;
  const lbl = (t: number) => time(t, d.tz);
  return (
    <div class="stack">
      <div class="tiles t5">
        <Stat label="Temperatur" value={n1(i?.Temperature)} unit="°C" big sub={`${n1(i?.min_temp)}–${n1(i?.max_temp)} °C idag`} />
        <Stat label="Luftfuktighet" value={n0(i?.Humidity)} unit="%" big />
        <Stat label="CO₂" value={n0(i?.CO2)} unit="ppm" big accent={co2Color(i?.CO2)} sub={co2Text(i?.CO2)}>
          <Co2Meter value={i?.CO2} />
        </Stat>
        <Stat label="Ljud" value={n0(i?.Noise)} unit="dB" big />
        <Stat label="Lufttryck" value={n0(i?.Pressure)} unit={` hPa ${trendArrow(i?.pressure_trend)}`} big />
      </div>
      <div class="grid three">
        <Card title="Temperatur" tone="warm" hint="°C · senaste dygnet"><Line points={d.hourly.inTemp} color="var(--warm)" height={320} label={lbl} /></Card>
        <Card title="CO₂" tone="good" hint="ppm · senaste dygnet"><Line points={d.hourly.co2} color="var(--good)" height={320} fmt={(v) => n0(v)} label={lbl} /></Card>
        <Card title="Luftfuktighet" tone="rain" hint="% · senaste dygnet"><Line points={d.hourly.inHum} color="var(--rain)" height={320} fmt={(v) => n0(v)} label={lbl} /></Card>
      </div>
    </div>
  );
}
