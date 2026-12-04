// Made-up but realistic Swedish weather, so the app can be tried without a Netatmo account.
import type { WeatherData, Series } from './store';
import type { Daily } from './aggregate';
import { addDays, todayKey } from './dates';

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

export function makeDemo(): WeatherData {
  const tz = 'Europe/Stockholm';
  const today = todayKey(tz);
  const r = rng(42);
  const rain: Daily = {}, tmin: Daily = {}, tmax: Daily = {}, gust: Daily = {}, wind: Daily = {};
  const start = `${Number(today.slice(0, 4)) - 3}-03-14`;
  for (let k = start; k <= today; k = addDays(k, 1)) {
    const doy = (Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)) - Date.UTC(+k.slice(0, 4), 0, 1)) / 86400000;
    const season = -Math.cos(((doy - 15) / 365) * 2 * Math.PI); // -1 winter, +1 summer
    const mean = 7 + 10 * season + (r() - 0.5) * 6;
    tmin[k] = Math.round((mean - 3 - r() * 3) * 10) / 10;
    tmax[k] = Math.round((mean + 3 + r() * 4) * 10) / 10;
    const wetChance = 0.45 + 0.1 * (doy > 180 && doy < 300 ? 1 : 0);
    rain[k] = r() < wetChance ? Math.round(Math.pow(r(), 2.2) * 25 * 10) / 10 : 0;
    gust[k] = Math.round(12 + Math.pow(r(), 2.5) * 75);
    wind[k] = Math.round(gust[k] * 0.45);
  }
  const now = Math.floor(Date.now() / 1000);
  const series = (f: (i: number) => number, step = 1800): Series =>
    Array.from({ length: Math.floor(86400 / step) }, (_, i) => [now - 86400 + i * step, Math.round(f(i) * 10) / 10]);
  const outTemp = series((i) => tmin[today] + (tmax[today] - tmin[today]) * Math.max(0, Math.sin(((i - 12) / 48) * Math.PI * 1.6)));
  const rainH = series(() => (r() < 0.2 ? r() * 1.5 : 0), 3600);
  rain[today] = Math.round(rainH.reduce((a, [, v]) => a + (v ?? 0), 0) * 10) / 10;
  const last = outTemp[outTemp.length - 1][1]!;
  return {
    tz,
    stationName: 'Demo – Villan',
    updatedAt: Date.now(),
    measuredAt: now - 240,
    live: {
      indoor: { time_utc: now - 240, Temperature: 21.4, Humidity: 41, CO2: 860, Noise: 38, Pressure: 1012.6, pressure_trend: 'down', min_temp: 20.6, max_temp: 22.1 },
      outdoor: { time_utc: now - 240, Temperature: last, Humidity: 84, min_temp: tmin[today], max_temp: tmax[today], date_min_temp: now - 6 * 3600, date_max_temp: now - 2 * 3600, temp_trend: 'up' },
      rain: { time_utc: now - 240, Rain: 0.2, sum_rain_1: 0.4, sum_rain_24: rain[today] },
      wind: { time_utc: now - 240, WindStrength: 14, WindAngle: 225, GustStrength: 29, GustAngle: 240, max_wind_str: gust[today], date_max_wind_str: now - 3 * 3600 },
    },
    modules: [
      { id: 'demo-main', type: 'NAMain', name: 'Inomhus', reachable: true, lastSeen: now - 240 },
      { id: 'demo-out', type: 'NAModule1', name: 'Ute', battery: 72, reachable: true, lastSeen: now - 240 },
      { id: 'demo-rain', type: 'NAModule3', name: 'Regnmätare', battery: 18, reachable: true, lastSeen: now - 240 },
      { id: 'demo-wind', type: 'NAModule2', name: 'Vindmätare', battery: 90, reachable: true, lastSeen: now - 240 },
    ],
    daily: { rain, tmin, tmax, gust, wind },
    hourly: {
      outTemp,
      rain: rainH,
      inTemp: series((i) => 20.8 + Math.sin(i / 8) * 0.6),
      co2: series((i) => 600 + Math.abs(Math.sin(i / 10)) * 500),
      inHum: series((i) => 40 + Math.sin(i / 12) * 3),
    },
    firstDay: start,
  };
}
