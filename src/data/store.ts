// Loads live + historical data, keeps it fresh, and caches it for offline use.
import { useEffect, useRef, useState, useCallback } from 'preact/hooks';
import { getStations, getMeasure, loadAuth, AuthError, type Dashboard, type Station, type Module } from '../api/netatmo';
import * as cache from './cache';
import type { Daily } from './aggregate';
import { keyFromTs, todayKey, addDays, startOfDayTs, type DayKey } from './dates';
import { makeDemo } from './demo';

export type Series = [number, number | null][]; // [unixSec, value]

export interface ModuleInfo {
  id: string;
  type: string;
  name: string;
  battery?: number;
  reachable?: boolean;
  lastSeen?: number;
}

export interface WeatherData {
  tz: string;
  stationName: string;
  updatedAt: number; // ms, when we last fetched
  measuredAt?: number; // unix sec, newest measurement
  live: { indoor?: Dashboard; outdoor?: Dashboard; rain?: Dashboard; wind?: Dashboard };
  modules: ModuleInfo[];
  daily: { rain: Daily; tmin: Daily; tmax: Daily; gust: Daily; wind: Daily };
  hourly: { outTemp: Series; rain: Series; inTemp: Series; co2: Series; inHum: Series };
  firstDay?: DayKey;
}

const LIVE_MS = 5 * 60_000;
const HOURLY_MS = 15 * 60_000;
const HISTORY_MS = 30 * 60_000;

export function isDemo() {
  return localStorage.getItem('homehub.demo') === '1';
}

interface HistEntry {
  days: Record<string, Daily>;
  until?: DayKey; // last day fully fetched
}

/** Fetch daily values for a module, only downloading days we don't already have. */
async function syncDaily(
  station: Station, mod: Module | undefined, types: string[], tz: string, onProgress: (s: string) => void,
): Promise<Record<string, Daily>> {
  const id = mod?._id ?? station._id;
  const key = `hist:${id}:${types.join(',')}`;
  const entry: HistEntry = (await cache.get<HistEntry>(key)) ?? { days: Object.fromEntries(types.map((t) => [t, {}])) };
  const today = todayKey(tz);
  // Re-fetch the last 2 days each time: today is still growing and yesterday may have late uploads.
  const fromKey = entry.until ? addDays(entry.until, -1) : null;
  const begin = fromKey
    ? startOfDayTs(fromKey, tz)
    : (mod?.last_setup ?? station.date_setup ?? Math.floor(Date.now() / 1000) - 3 * 365 * 86400);
  if (!entry.until) onProgress('Hämtar historik första gången…');
  const rows = await getMeasure({ deviceId: station._id, moduleId: mod?._id, scale: '1day', types, dateBegin: begin });
  for (const [ts, ...vals] of rows) {
    const k = keyFromTs(ts, tz);
    types.forEach((t, i) => {
      const v = vals[i];
      if (v != null && Number.isFinite(v)) (entry.days[t] ??= {})[k] = v;
    });
  }
  entry.until = addDays(today, -1);
  await cache.set(key, entry);
  return entry.days;
}

async function fetchHourly(station: Station, mod: Module | undefined, scale: '30min' | '1hour', types: string[]) {
  const begin = Math.floor(Date.now() / 1000) - 26 * 3600;
  const rows = await getMeasure({ deviceId: station._id, moduleId: mod?._id, scale, types, dateBegin: begin });
  return types.map((_, i) => rows.map((r) => [r[0], r[i + 1] ?? null] as [number, number | null]));
}

function pickStation(stations: Station[]) {
  const st = stations[0];
  if (!st) throw new Error('Ingen väderstation hittades på kontot.');
  const by = (t: Module['type']) => st.modules.find((m) => m.type === t);
  return { st, outdoor: by('NAModule1'), wind: by('NAModule2'), rain: by('NAModule3') };
}

export type Status = 'idle' | 'loading' | 'ok' | 'offline' | 'auth' | 'error';

export function useWeather() {
  const [data, setData] = useState<WeatherData | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [message, setMessage] = useState<string>('');
  const dataRef = useRef<WeatherData | null>(null);
  const lastHourly = useRef(0);
  const lastHistory = useRef(0);
  const busy = useRef(false);

  const commit = (d: WeatherData) => {
    dataRef.current = d;
    setData(d);
    cache.set('snapshot', d).catch(() => {});
  };

  const tick = useCallback(async (force = false) => {
    if (busy.current) return;
    busy.current = true;
    try {
      if (isDemo()) {
        commit(makeDemo());
        setStatus('ok');
        setMessage('');
        return;
      }
      if (!loadAuth()) {
        setStatus('auth');
        setMessage('Koppla Netatmo under Inställningar.');
        return;
      }
      const stations = await getStations();
      const { st, outdoor, wind, rain } = pickStation(stations);
      const tz = st.place?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;
      const prev = dataRef.current;
      const live = {
        indoor: st.dashboard_data,
        outdoor: outdoor?.dashboard_data,
        rain: rain?.dashboard_data,
        wind: wind?.dashboard_data,
      };
      const modules: ModuleInfo[] = [
        { id: st._id, type: 'NAMain', name: st.module_name || 'Inomhus', reachable: st.reachable, lastSeen: st.dashboard_data?.time_utc },
        ...st.modules.map((m) => ({
          id: m._id, type: m.type, name: m.module_name || m.type, battery: m.battery_percent, reachable: m.reachable, lastSeen: m.dashboard_data?.time_utc,
        })),
      ];
      let daily = prev?.daily ?? { rain: {}, tmin: {}, tmax: {}, gust: {}, wind: {} };
      let hourly = prev?.hourly ?? { outTemp: [], rain: [], inTemp: [], co2: [], inHum: [] };
      const now = Date.now();
      const progress = (s: string) => setMessage(s);

      if (force || now - lastHistory.current > HISTORY_MS || !prev) {
        const [r, t, w] = await Promise.all([
          rain ? syncDaily(st, rain, ['sum_rain'], tz, progress) : Promise.resolve({} as Record<string, Daily>),
          outdoor ? syncDaily(st, outdoor, ['min_temp', 'max_temp'], tz, progress) : Promise.resolve({} as Record<string, Daily>),
          wind ? syncDaily(st, wind, ['guststrength', 'windstrength'], tz, progress) : Promise.resolve({} as Record<string, Daily>),
        ]);
        daily = { rain: r.sum_rain ?? {}, tmin: t.min_temp ?? {}, tmax: t.max_temp ?? {}, gust: w.guststrength ?? {}, wind: w.windstrength ?? {} };
        lastHistory.current = now;
      }
      if (force || now - lastHourly.current > HOURLY_MS || !prev) {
        const [[outTemp], [rainH], [inTemp, co2, inHum]] = await Promise.all([
          outdoor ? fetchHourly(st, outdoor, '30min', ['temperature']) : Promise.resolve([[]] as Series[]),
          rain ? fetchHourly(st, rain, '1hour', ['sum_rain']) : Promise.resolve([[]] as Series[]),
          fetchHourly(st, undefined, '30min', ['temperature', 'co2', 'humidity']),
        ]);
        hourly = { outTemp, rain: rainH, inTemp, co2, inHum };
        lastHourly.current = now;
      }

      // Today's values from the live data are newer than the daily history.
      const today = todayKey(tz);
      daily = { ...daily, rain: { ...daily.rain }, tmin: { ...daily.tmin }, tmax: { ...daily.tmax }, gust: { ...daily.gust } };
      if (live.rain?.sum_rain_24 != null) daily.rain[today] = live.rain.sum_rain_24;
      if (live.outdoor?.min_temp != null) daily.tmin[today] = live.outdoor.min_temp;
      if (live.outdoor?.max_temp != null) daily.tmax[today] = live.outdoor.max_temp;
      if (live.wind?.max_wind_str != null) daily.gust[today] = Math.max(daily.gust[today] ?? 0, live.wind.max_wind_str);

      const firstDay = Object.keys(daily.rain).concat(Object.keys(daily.tmin)).sort()[0];
      commit({
        tz,
        stationName: st.station_name || st.home_name || 'Väderstation',
        updatedAt: now,
        measuredAt: Math.max(...[live.outdoor, live.indoor, live.rain, live.wind].map((d) => d?.time_utc ?? 0)),
        live,
        modules,
        daily,
        hourly,
        firstDay,
      });
      setStatus('ok');
      setMessage('');
    } catch (e) {
      if (e instanceof AuthError) {
        setStatus('auth');
        setMessage(`Netatmo-inloggningen fungerar inte: ${e.message}`);
      } else if (!navigator.onLine || e instanceof TypeError) {
        setStatus('offline');
        setMessage('Ingen anslutning – visar senast hämtade värden.');
      } else {
        setStatus('error');
        setMessage(String((e as Error).message || e));
      }
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    // Show cached data instantly, then refresh.
    cache.get<WeatherData>('snapshot').then((snap) => {
      if (snap && !dataRef.current && !isDemo()) {
        dataRef.current = snap;
        setData(snap);
      }
      tick();
    });
    const id = setInterval(() => tick(), LIVE_MS);
    const onOnline = () => tick();
    const onVisible = () => document.visibilityState === 'visible' && tick();
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(id);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [tick]);

  const reset = useCallback(async () => {
    await cache.clear();
    dataRef.current = null;
    lastHistory.current = 0;
    lastHourly.current = 0;
    setData(null);
    tick(true);
  }, [tick]);

  return { data, status, message, refresh: () => tick(true), reset };
}
