import { useEffect, useRef, useState } from 'preact/hooks';
import { useWeather } from './data/store';
import { Overview } from './screens/Overview';
import { Rain } from './screens/Rain';
import { Temperature } from './screens/Temperature';
import { Wind } from './screens/Wind';
import { Indoor } from './screens/Indoor';
import { Settings, loadPrefs } from './screens/Settings';
import { time, dayLabel } from './i18n/sv';
import { todayKey, isoWeek } from './data/dates';

const TABS: [string, string][] = [
  ['overview', 'Översikt'],
  ['rain', 'Regn'],
  ['temp', 'Temperatur'],
  ['wind', 'Vind'],
  ['indoor', 'Inomhus'],
  ['settings', '⚙'],
];

function useClock() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/** Keep the screen on while the app is visible (re-acquired after the tab comes back). */
function useWakeLock() {
  useEffect(() => {
    let lock: any = null;
    const acquire = async () => {
      try {
        lock = await (navigator as any).wakeLock?.request('screen');
      } catch {
        /* not supported or denied; Fully Kiosk can keep the screen on instead */
      }
    };
    const onVis = () => document.visibilityState === 'visible' && acquire();
    acquire();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      lock?.release?.();
    };
  }, []);
}

export function App() {
  const { data, status, message, refresh, reset } = useWeather();
  const [tab, setTab] = useState(status === 'auth' ? 'settings' : 'overview');
  const [prefs, setPrefs] = useState(loadPrefs());
  const [wake, setWake] = useState(false); // tap during night mode brightens for a while
  const now = useClock();
  useWakeLock();

  const tz = data?.tz ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' }).format(now));
  const { nightFrom: nf, nightTo: nt } = prefs;
  const night = nf !== nt && (nf < nt ? hour >= nf && hour < nt : hour >= nf || hour < nt) && !wake;

  // Go to settings when not connected; return to overview after idle time.
  useEffect(() => {
    if (status === 'auth' && !data) setTab('settings');
  }, [status, data]);
  const idleTimer = useRef<number | undefined>(undefined);
  const wakeTimer = useRef<number | undefined>(undefined);
  const onTouch = () => {
    clearTimeout(idleTimer.current);
    if (prefs.idleMinutes > 0) idleTimer.current = window.setTimeout(() => setTab('overview'), prefs.idleMinutes * 60_000);
    if (night || wake) {
      setWake(true);
      clearTimeout(wakeTimer.current);
      wakeTimer.current = window.setTimeout(() => setWake(false), 60_000);
    }
  };

  const today = todayKey(tz, now);
  const stale = data?.measuredAt ? now / 1000 - data.measuredAt > 45 * 60 : false;
  const lowBattery = data?.modules.filter((m) => m.battery != null && m.battery < 20) ?? [];

  return (
    <div class={`app ${night ? 'night' : ''}`} onPointerDown={onTouch}>
      <header>
        <div class="clock">
          {time(now / 1000, tz)}
          <span class="date">{dayLabel(today)} · v{isoWeek(today)}</span>
        </div>
        <nav>
          {TABS.map(([id, label]) => (
            <button key={id} class={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>
          ))}
        </nav>
        <div class="status" onClick={refresh} title="Tryck för att uppdatera">
          {status === 'offline' && <span class="badge bad">Offline</span>}
          {status === 'error' && <span class="badge bad">Fel</span>}
          {stale && <span class="badge warn">Gammal data</span>}
          {lowBattery.length > 0 && <span class="badge warn">🔋 {lowBattery.map((m) => m.name).join(', ')}</span>}
          {data && <span class="muted">Uppdaterad {time(data.measuredAt || data.updatedAt / 1000, tz)}</span>}
        </div>
      </header>
      {message && status !== 'ok' && tab !== 'settings' && <div class="banner">{message}</div>}
      <main>
        {tab === 'settings' || !data ? (
          tab === 'settings' ? (
            <Settings d={data} status={status} message={message} onChanged={refresh} onReset={reset} prefs={prefs} setPrefs={setPrefs} />
          ) : (
            <div class="loading">{message || 'Hämtar väderdata…'}</div>
          )
        ) : tab === 'rain' ? (
          <Rain d={data} />
        ) : tab === 'temp' ? (
          <Temperature d={data} />
        ) : tab === 'wind' ? (
          <Wind d={data} />
        ) : tab === 'indoor' ? (
          <Indoor d={data} />
        ) : (
          <Overview d={data} go={setTab} />
        )}
      </main>
    </div>
  );
}
